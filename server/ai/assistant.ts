import { ThinkingLevel } from '@google/genai';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AgriMartProduct,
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
import { getFarmerRewardBalanceBreakdown } from '../db/repositories/rewards.ts';
import { getMarketplaceSettings, listProducts } from '../agrimart/repository.ts';
import { computeAgriMartCheckoutQuote } from '../agrimart/redemption.ts';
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

const AGRIMART_INTENT_REGEX =
  /(agrimart|agri mart|shop|buy|tool|fertilizer|manure|seed|spray|sprayer|irrigation|drip|safety|glove|tarpaulin|point|redeem|reward|discount|ಅಗ್ರಿಮಾರ್ಟ್|ಖರೀದ|ಗೊಬ್ಬರ|ಬೀಜ|ಉಪಕರಣ|ಸಿಂಪಡ|ನೀರಾವರಿ|ಸುರಕ್ಷತ|ಪಾಯಿಂಟ್|ಅಂಕ|ಬಹುಮಾನ|रिवॉर्ड|पॉइंट|खाद|उर्वरक|बीज|औजार|उपकरण|स्प्रेयर|सिंचाई|खरीद|छूट)/i;

const CATEGORY_KEYWORD_MAP: Array<{ slug: string; pattern: RegExp }> = [
  { slug: 'fertilizers', pattern: /(fertilizer|urea|bio|npk|ಗೊಬ್ಬರ|ರಸಗೊಬ್ಬರ|खाद|उर्वरक)/i },
  { slug: 'organic-manure', pattern: /(manure|neem|compost|ಸಾವಯವ|ಬೇವಿನ|जैविक|खाद|नीम)/i },
  { slug: 'seeds', pattern: /(seed|ಬೀಜ|बीज)/i },
  { slug: 'sprayers', pattern: /(spray|sprayer|ಸಿಂಪಡ|स्प्रेयर|छिड़काव)/i },
  { slug: 'farming-tools', pattern: /(tool|shears|sickle|kit|ಉಪಕರಣ|ಕತ್ತರಿ|औजार|उपकरण|कटर)/i },
  { slug: 'irrigation-equipment', pattern: /(irrigation|drip|pipe|ನೀರಾವರಿ|ಹನಿ|सिंचाई|ड्रिप)/i },
  { slug: 'safety-equipment', pattern: /(safety|mask|glove|goggle|ಸುರಕ್ಷತ|सुरक्षा)/i },
  { slug: 'other-essentials', pattern: /(tarpaulin|sheet|ಟಾರ್ಪಾಲಿನ್|तिरपाल)/i },
];

function matchAgriMartProductsForQuery(db: DatabaseSync, question: string): AgriMartProduct[] {
  if (!AGRIMART_INTENT_REGEX.test(question)) {
    return [];
  }
  const matchedSlugs = CATEGORY_KEYWORD_MAP.filter((entry) => entry.pattern.test(question)).map(
    (e) => e.slug
  );
  const allProducts = listProducts(db, { inStockOnly: true });
  if (matchedSlugs.length > 0) {
    const filtered = allProducts.filter((p) => matchedSlugs.includes(p.categorySlug));
    if (filtered.length > 0) return filtered.slice(0, 6);
  }
  return allProducts.slice(0, 6);
}

function detectSuggestedAction(
  query: string,
  matchedSnapshots: CommodityMarketSnapshot[],
  matchedAgriMartProducts: AgriMartProduct[]
): AssistantReply['suggestedAction'] {
  const lower = query.toLowerCase();
  if (matchedAgriMartProducts.length > 0 || AGRIMART_INTENT_REGEX.test(lower)) {
    return 'open_agrimart';
  }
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
  const matchedAgriMartProducts = matchAgriMartProductsForQuery(db, question);

  const summary = getMarketDatasetSummary(db);

  let farmerContext = '';
  let availableRewardPoints: number | null = null;
  if (input.user && input.user.role === 'farmer') {
    const balance = getFarmerRewardBalanceBreakdown(db, input.user.id);
    availableRewardPoints = balance.availablePoints;
    farmerContext += `\nFarmer's AgriMart Reward Balance: ${balance.availablePoints} points available (Earned: ${balance.earnedPoints}, Redeemed: ${balance.redeemedPoints}, Refunded: ${balance.refundedPoints}).`;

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

  let agriMartContext = '';
  if (matchedAgriMartProducts.length > 0) {
    const settings = getMarketplaceSettings(db);
    const pointsForPreview = availableRewardPoints ?? 0;
    const productLines = matchedAgriMartProducts.map((p) => {
      const maxQuote = computeAgriMartCheckoutQuote({
        subtotalInr: p.salePriceInr,
        availablePoints: pointsForPreview,
        requestedPoints: Math.min(
          pointsForPreview,
          p.maxRedeemablePoints ?? pointsForPreview
        ),
        productMaxPointsSum: p.maxRedeemablePoints,
        settings,
      });
      const pointsHint =
        availableRewardPoints !== null
          ? maxQuote.appliedPoints > 0
            ? `With farmer's ${availableRewardPoints} pts, can redeem ${maxQuote.appliedPoints} pts for ₹${maxQuote.rewardDiscountInr.toFixed(0)} off (product payable after discount: ₹${(p.salePriceInr - maxQuote.rewardDiscountInr).toFixed(0)} + ₹${maxQuote.deliveryChargesInr.toFixed(0)} delivery if applicable).`
            : `Farmer has ${availableRewardPoints} pts (minimum ${settings.minRedeemPoints} pts needed to redeem).`
          : `Demo catalog item (sign in as a farmer to redeem points).`;
      return `- ${p.nameEn} [Category: ${p.categoryNameEn}]: Price ₹${p.salePriceInr} (Orig ₹${p.originalPriceInr}), Stock: ${p.stockQuantity} ${p.unitLabel}. ${pointsHint}`;
    });
    agriMartContext = `AGRIMART REWARD STORE CATALOG (Conversion: ${settings.pointsPerUnit} pts = ₹${settings.discountInrPerUnit} discount, Min redeem: ${settings.minRedeemPoints} pts, Max discount: ${settings.maxDiscountPercent}% of product price):\n${productLines.join('\n')}`;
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
2. Only cite AgriMart products, prices, stock, and reward discounts from the AGRIMART REWARD STORE CATALOG provided below. Clearly note that starter products are demo marketplace items where applicable, and never invent prices or stock.
3. NEVER invent mandi names, market names, or district-specific prices.
4. Always distinguish Minimum Support Price (MSP) from Modal Market Price, and mention the exact dataset price date.
5. If MSP or a date's modal price is listed as UNAVAILABLE, clearly say it is not available in the report.
6. NEVER guarantee future prices and NEVER automatically accept offers or place orders without farmer confirmation.
7. Keep responses concise (3 to 5 clear sentences, plain text without markdown asterisks or bullet symbols) so they read naturally aloud with text-to-speech.
`.trim();

  const prompt = [
    `DATASET OVERVIEW: Report Date ${summary.reportDate ?? 'Unknown'}, Source: ${summary.sourceReport ?? 'Uploaded CSV'}, Tracked commodities (${summary.totalCommodities}): ${summary.commodityGroups.map((g) => g.group).join(', ')}.`,
    `VERIFIED CSV MARKET RECORDS MATCHING THIS QUESTION:\n${serializeSnapshotsForPrompt(matchedSnapshots)}`,
    agriMartContext,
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
    matchedAgriMartProducts,
    suggestedAction: detectSuggestedAction(question, matchedSnapshots, matchedAgriMartProducts),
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
