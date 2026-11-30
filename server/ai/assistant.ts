import { ThinkingLevel } from '@google/genai';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AssistantReply,
  AuthUser,
  BuyerOffer,
  CommodityMarketSnapshot,
  CropListing,
  LanguageCode,
} from '../../shared/types.ts';
import { getLocalizedCropName, matchCommoditiesFromQuery } from '../../shared/cropNames.ts';
import {
  getMarketDatasetSummary,
  listCommoditySnapshots,
} from '../db/repositories/marketPrices.ts';
import { listFarmerListings } from '../db/repositories/listings.ts';
import { listOffersForFarmer } from '../db/repositories/offers.ts';
import { getGeminiClient, withGeminiRetry } from './geminiClient.ts';

async function generateAssistantText(prompt: string, systemInstruction: string): Promise<string> {
  const ai = getGeminiClient();
  try {
    const response = await withGeminiRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      1
    );
    const text = (response.text ?? '').trim();
    if (text) return text;
  } catch (primaryErr) {
    console.warn(
      '[CropConnect] Primary model gemini-4-hydrogen busy, falling back to gemini-3.1-flash-lite:',
      primaryErr instanceof Error ? primaryErr.message.slice(0, 160) : primaryErr
    );
  }

  // Secondary fast free model fallback during transient high-demand spikes
  const fallback = await withGeminiRetry(
    () =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          systemInstruction,
        },
      }),
    1
  );
  return (fallback.text ?? '').trim();
}

function detectQueryLanguage(question: string, fallbackLang: LanguageCode): LanguageCode {
  if (/[\u0C80-\u0CFF]/.test(question)) {
    return 'kn-IN';
  }
  if (/[\u0900-\u097F]/.test(question)) {
    return 'hi-IN';
  }
  return fallbackLang;
}

function languageDirective(lang: LanguageCode): string {
  if (lang === 'kn-IN') {
    return 'Respond ONLY in simple, warm, everyday Kannada (ಕನ್ನಡ) using Kannada script. Do NOT reply in English. Spell out terms like ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆ (MSP) naturally in Kannada. Use easy spoken phrasing suitable for reading aloud to a farmer.';
  }
  if (lang === 'hi-IN') {
    return 'Respond ONLY in simple, warm, everyday Hindi (हिन्दी) using Devanagari script. Do NOT reply in English. Use easy spoken phrasing suitable for reading aloud to a farmer.';
  }
  return 'Respond in simple, clear, friendly English suitable for reading aloud to a farmer. Avoid jargon.';
}

function serializeSnapshotsForPrompt(snapshots: CommodityMarketSnapshot[]): string {
  if (snapshots.length === 0) return 'No specific crop matched in the CSV dataset.';
  return snapshots
    .map((s) => {
      const mspText =
        s.mspRsPerQuintal !== null
          ? `₹${s.mspRsPerQuintal.toFixed(2)} ${s.priceUnit}`
          : 'UNAVAILABLE (no MSP in dataset)';
      const historyLines = s.history
        .map((h) => {
          const modal =
            h.modalPriceRsPerQuintal !== null
              ? `₹${h.modalPriceRsPerQuintal.toFixed(2)} ${h.priceUnit}`
              : 'UNAVAILABLE';
          const arrival =
            h.arrivalMetricTonnes !== null
              ? `${h.arrivalMetricTonnes.toFixed(2)} ${h.arrivalUnit}`
              : 'UNAVAILABLE';
          return `  - Date ${h.priceDate}: Modal Price = ${modal}, Arrival = ${arrival}`;
        })
        .join('\n');

      return [
        `Commodity: ${s.commodity} (${s.commodityGroup})`,
        `Report Date: ${s.reportDate} | Source: ${s.sourceReport}`,
        `MSP: ${mspText}`,
        `Daily records:`,
        historyLines,
      ].join('\n');
    })
    .join('\n\n');
}

function detectSuggestedAction(
  query: string,
  matchedSnapshots: CommodityMarketSnapshot[]
): AssistantReply['suggestedAction'] {
  const lower = query.toLowerCase();
  if (/(sell|list|ಮಾರ|ಮಾರಾಟ|बेच|लिस्ट)/i.test(lower)) {
    return 'sell_crop';
  }
  if (/(offer|bid|buyer|ಆಫರ್|ಖರೀದಿದಾರ|ऑफर|खरीदार|बोली)/i.test(lower)) {
    return 'view_offers';
  }
  if (matchedSnapshots.length > 0 || /(price|rate|msp|ಬೆಲೆ|ದರ|भाव|दाम|रेट)/i.test(lower)) {
    return 'check_price';
  }
  return null;
}

export async function runAgriculturalAssistant(
  db: DatabaseSync,
  input: {
    question: string;
    language: LanguageCode;
    user?: AuthUser | null;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  }
): Promise<AssistantReply> {
  const question = input.question.trim();
  if (!question) {
    throw new Error('Please ask a question by speaking or typing.');
  }

  const effectiveLanguage = detectQueryLanguage(question, input.language);
  const matchedCommodityNames = matchCommoditiesFromQuery(question);
  const matchedSnapshots =
    matchedCommodityNames.length > 0
      ? listCommoditySnapshots(db, { commodities: matchedCommodityNames })
      : [];

  const summary = getMarketDatasetSummary(db);

  let farmerContext = '';
  if (input.user && input.user.role === 'farmer') {
    const listings = listFarmerListings(db, input.user.id).slice(0, 5);
    const offers = listOffersForFarmer(db, input.user.id)
      .filter((o) => o.status === 'pending')
      .slice(0, 6);

    if (listings.length > 0) {
      farmerContext += `\nFarmer's active listings:\n${listings
        .map(
          (l) =>
            `- #${l.id}: ${l.cropName} (${l.quantityDisplay}, ${l.location}), Expected ₹${l.expectedPricePerQuintal}/quintal, Status: ${l.status}, Pending offers: ${l.offerCount}`
        )
        .join('\n')}`;
    }
    if (offers.length > 0) {
      farmerContext += `\nPending buyer offers for this farmer:\n${offers
        .map(
          (o) =>
            `- ${o.buyerBusinessName} offered ₹${o.offeredPricePerQuintal}/quintal for ${o.quantityKg} kg of ${o.listingCropName} (${o.pickupOrDelivery})`
        )
        .join('\n')}`;
    }
  }

  const conversationSnippet = (input.history ?? [])
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Farmer' : 'CropConnect'}: ${m.text}`)
    .join('\n');

  const systemInstruction = `
You are CropConnect, a friendly voice-first agricultural helper for Indian farmers.
${languageDirective(effectiveLanguage)}

STRICT DATA ACCURACY RULES:
1. Only cite market prices from the VERIFIED CSV MARKET RECORDS provided below.
2. NEVER invent prices, mandi names, market names, or district-specific prices. The dataset contains report-level aggregated figures only.
3. Always distinguish Minimum Support Price (MSP) from Modal Market Price.
4. Always mention the exact price date from the dataset (for example, 28 Nov 2026 — localized in Kannada/Hindi when answering in Kannada/Hindi). NEVER claim an older report date is "today's live price".
5. If MSP or a date's modal price is listed as UNAVAILABLE (for example, Onion, Potato, and Tomato have no MSP in the dataset), clearly say it is not available in the report.
6. If the farmer asks about a crop NOT in the dataset (${summary.totalCommodities} tracked commodities), politely say that crop's market price is not available in the current report.
7. NEVER guarantee future prices and NEVER automatically accept offers or make financial decisions for the farmer.
8. Keep responses concise (3 to 5 clear sentences, plain text without markdown asterisks or bullet symbols) so they read naturally aloud with text-to-speech.
`.trim();

  const prompt = [
    `DATASET OVERVIEW: Report Date ${summary.reportDate ?? 'Unknown'}, Source: ${summary.sourceReport ?? 'Uploaded CSV'}, Tracked commodities (${summary.totalCommodities}): ${summary.commodityGroups.map((g) => g.group).join(', ')}.`,
    `VERIFIED CSV MARKET RECORDS MATCHING THIS QUESTION:\n${serializeSnapshotsForPrompt(matchedSnapshots)}`,
    farmerContext ? `FARMER ACCOUNT CONTEXT:${farmerContext}` : '',
    conversationSnippet ? `RECENT CONVERSATION:\n${conversationSnippet}` : '',
    `FARMER QUESTION: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const replyText = await generateAssistantText(prompt, systemInstruction);
  if (!replyText) {
    throw new Error('The assistant returned an empty response. Please try again.');
  }

  return {
    replyText,
    language: effectiveLanguage,
    matchedCommodities: matchedSnapshots,
    suggestedAction: detectSuggestedAction(question, matchedSnapshots),
  };
}

export async function explainBuyerOffersWithAI(
  db: DatabaseSync,
  input: {
    listing: CropListing;
    offers: BuyerOffer[];
    language: LanguageCode;
  }
): Promise<{ explanation: string; matchedSnapshot: CommodityMarketSnapshot | null }> {
  const pendingOffers = input.offers.filter((o) => o.status === 'pending');
  if (pendingOffers.length === 0) {
    throw new Error('There are no pending buyer offers to compare right now.');
  }

  const matchedSnapshot = input.listing.commodityMatch
    ? (listCommoditySnapshots(db, { commodities: [input.listing.commodityMatch] })[0] ?? null)
    : null;

  const localizedCrop = input.listing.commodityMatch
    ? getLocalizedCropName(input.listing.commodityMatch, input.language)
    : input.listing.cropName;

  const offerLines = pendingOffers
    .map(
      (o, idx) =>
        `Offer ${idx + 1}: ${o.buyerBusinessName} (${o.buyerCity || 'Verified Buyer'}) — ₹${o.offeredPricePerQuintal} per quintal, Quantity requested: ${o.quantityKg} kg, Delivery/Pickup: ${o.pickupOrDelivery.replace('_', ' ')}${o.deliveryNotes ? ` (${o.deliveryNotes})` : ''}`
    )
    .join('\n');

  const marketContext = matchedSnapshot
    ? serializeSnapshotsForPrompt([matchedSnapshot])
    : 'No matching CSV market price record available for this crop.';

  const systemInstruction = `
You are CropConnect helping a farmer compare competing buyer offers clearly and fairly.
${languageDirective(input.language)}

RULES:
1. Clearly state each buyer's name, offered price per quintal, and the exact rupee difference per quintal between the highest and lower offers.
2. Compare requested quantities and pickup vs. delivery conditions (farm pickup saves farmer transport cost; market delivery requires farmer transport).
3. If verified CSV market data (Modal Price or MSP) is available, mention it with its exact report date as a reference. If MSP is unavailable, mention that clearly.
4. NEVER predict future prices and NEVER tell the farmer that you have accepted an offer. Always end by reminding the farmer to check quantity and pickup/delivery terms and decide personally.
5. Keep the response plain text (no markdown symbols), clear, and 4 to 6 short sentences suitable for reading aloud.
`.trim();

  const prompt = [
    `FARMER'S CROP LISTING: ${localizedCrop} (${input.listing.cropName}), Quantity available: ${input.listing.quantityKg} kg, Location: ${input.listing.location}, Farmer's expected price: ₹${input.listing.expectedPricePerQuintal} per quintal.`,
    `BUYER OFFERS:\n${offerLines}`,
    `VERIFIED CSV MARKET DATA:\n${marketContext}`,
    `Explain and compare these buyer offers simply for the farmer.`,
  ].join('\n\n');

  const explanation = await generateAssistantText(prompt, systemInstruction);
  if (!explanation) {
    throw new Error('Could not generate an offer comparison right now.');
  }

  return { explanation, matchedSnapshot };
}
