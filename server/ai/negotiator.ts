import { ThinkingLevel, Type } from '@google/genai';
import type { DatabaseSync } from 'node:sqlite';
import type {
  CropListing,
  FarmerOfferPreference,
  LanguageCode,
  NegotiatorAnalysisResult,
} from '../../shared/types.ts';
import { compareListingOffers } from '../comparison/offerComparator.ts';
import { listCommoditySnapshots } from '../db/repositories/marketPrices.ts';
import { listOffersForListing } from '../db/repositories/offers.ts';
import { listCounteroffersForListing } from '../db/repositories/negotiations.ts';
import { getGeminiClient, withGeminiRetry } from './geminiClient.ts';

function languageInstruction(lang: LanguageCode): string {
  if (lang === 'kn-IN') {
    return 'Write all user-facing strings (summary, marketComparisonNote, counterofferRationale, draftMessageToBuyer, negotiationTips) in simple, everyday Kannada (ಕನ್ನಡ script) that a farmer can easily read or listen to.';
  }
  if (lang === 'hi-IN') {
    return 'Write all user-facing strings (summary, marketComparisonNote, counterofferRationale, draftMessageToBuyer, negotiationTips) in simple, everyday Hindi (हिन्दी Devanagari script) that a farmer can easily read or listen to.';
  }
  return 'Write all user-facing strings in clear, plain, everyday English suitable for a farmer.';
}

function roundToNearestTen(n: number): number {
  return Math.max(50, Math.round(n / 10) * 10);
}

/**
 * Deterministic baseline calculation for market reference comparison and bounded counteroffer price.
 * Ensures CropConnect Negotiator AI never invents ungrounded numbers.
 */
function computeNegotiationBounds(input: {
  highestOfferPrice: number;
  expectedPrice: number;
  modalPrice: number | null;
  mspPrice: number | null;
}): {
  baselineCounterPrice: number;
  minReasonable: number;
  maxReasonable: number;
  highestOfferVsModalDiff: number | null;
  positionLabel: 'above_reference' | 'below_reference' | 'near_reference' | 'unavailable';
} {
  let positionLabel: 'above_reference' | 'below_reference' | 'near_reference' | 'unavailable' =
    'unavailable';
  let highestOfferVsModalDiff: number | null = null;

  if (input.modalPrice !== null && input.modalPrice > 0) {
    highestOfferVsModalDiff = Math.round((input.highestOfferPrice - input.modalPrice) * 100) / 100;
    const pctDiff = highestOfferVsModalDiff / input.modalPrice;
    if (pctDiff > 0.03) positionLabel = 'above_reference';
    else if (pctDiff < -0.03) positionLabel = 'below_reference';
    else positionLabel = 'near_reference';
  }

  // Reasonable counteroffer anchored in real offers, farmer expectation, and available reference price
  const anchors = [input.highestOfferPrice, input.expectedPrice];
  if (input.modalPrice !== null && input.modalPrice > 0) anchors.push(input.modalPrice);
  if (input.mspPrice !== null && input.mspPrice > 0) anchors.push(input.mspPrice);

  const upperAnchor = Math.max(...anchors);
  const rawSuggestion =
    upperAnchor > input.highestOfferPrice
      ? input.highestOfferPrice + (upperAnchor - input.highestOfferPrice) * 0.65
      : input.highestOfferPrice * 1.04;

  const baselineCounterPrice = roundToNearestTen(rawSuggestion);
  const minReasonable = Math.max(10, Math.round(input.highestOfferPrice * 0.95));
  const maxReasonable = Math.round(Math.max(upperAnchor * 1.15, input.highestOfferPrice * 1.25));

  return {
    baselineCounterPrice,
    minReasonable,
    maxReasonable,
    highestOfferVsModalDiff,
    positionLabel,
  };
}

interface NegotiatorAiJson {
  recommendedOfferId?: number;
  suggestedCounterPricePerQuintal?: number;
  summary?: string;
  marketComparisonNote?: string;
  counterofferRationale?: string;
  draftMessageToBuyer?: string;
  negotiationTips?: string[];
}

export async function runCropConnectNegotiatorAI(
  db: DatabaseSync,
  input: {
    listing: CropListing;
    language: LanguageCode;
    preference?: FarmerOfferPreference;
    targetOfferId?: number;
  }
): Promise<NegotiatorAnalysisResult> {
  const allOffers = listOffersForListing(db, input.listing.id);
  const pendingOffers = allOffers.filter((o) => o.status === 'pending');

  if (pendingOffers.length === 0) {
    throw new Error('There are no pending buyer offers on this listing to negotiate.');
  }

  const matchedSnapshot = input.listing.commodityMatch
    ? (listCommoditySnapshots(db, { commodities: [input.listing.commodityMatch] })[0] ?? null)
    : null;

  const comparison = compareListingOffers({
    listing: input.listing,
    offers: pendingOffers,
    preference: input.preference ?? 'balanced',
    marketReference: matchedSnapshot,
  });

  const history = listCounteroffersForListing(db, input.listing.id).slice(0, 6);
  const defaultTarget =
    (input.targetOfferId
      ? comparison.offers.find((c) => c.offer.id === input.targetOfferId)
      : null) ??
    comparison.offers.find((c) => c.isBestMatch) ??
    comparison.offers[0];

  const bounds = computeNegotiationBounds({
    highestOfferPrice: comparison.highestPricePerQuintal ?? defaultTarget.offer.offeredPricePerQuintal,
    expectedPrice: input.listing.expectedPricePerQuintal,
    modalPrice: matchedSnapshot?.latestAvailableModalPrice ?? null,
    mspPrice: matchedSnapshot?.mspRsPerQuintal ?? null,
  });

  const marketSummaryText = matchedSnapshot
    ? [
        `Commodity: ${matchedSnapshot.commodity} (${matchedSnapshot.commodityGroup})`,
        `Report Date: ${matchedSnapshot.reportDate} | Latest Modal Price: ${
          matchedSnapshot.latestAvailableModalPrice !== null
            ? `₹${matchedSnapshot.latestAvailableModalPrice}/quintal (on ${matchedSnapshot.latestAvailableModalPriceDate})`
            : 'UNAVAILABLE'
        }`,
        `MSP: ${
          matchedSnapshot.mspRsPerQuintal !== null
            ? `₹${matchedSnapshot.mspRsPerQuintal}/quintal`
            : 'UNAVAILABLE in CSV dataset'
        }`,
        `Highest Offer vs Modal Price: ${
          bounds.highestOfferVsModalDiff !== null
            ? `${bounds.highestOfferVsModalDiff >= 0 ? '+' : ''}₹${bounds.highestOfferVsModalDiff}/quintal (${bounds.positionLabel})`
            : 'Cannot compare because modal price is unavailable'
        }`,
      ].join('\n')
    : 'No matching CSV market-price record is available for this crop. State honestly that no CSV reference price is available.';

  const offersText = comparison.offers
    .map(
      (c, i) =>
        `${i + 1}. Offer ID ${c.offer.id} — ${c.offer.buyerBusinessName} (${c.offer.buyerCity || 'Verified Buyer'}): ₹${c.offer.offeredPricePerQuintal}/quintal, Qty: ${c.offer.quantityKg} kg (${c.quantityCoveragePercent}% of listing), Total: ₹${c.totalOfferedAmountInr}, Delivery: ${c.offer.pickupOrDelivery}, Additional Charges: ${c.additionalChargesInr !== null ? `₹${c.additionalChargesInr}` : 'Not specified'}, Validity: ${c.offer.validUntil ?? 'Not specified'}, Status: ${c.offer.buyerResponseStatus}${c.isHighestPrice ? ' [HIGHEST PRICE]' : ''}${c.isBestMatch ? ' [BEST MATCH]' : ''}`
    )
    .join('\n');

  const historyText =
    history.length > 0
      ? history
          .map(
            (h) =>
              `- Counteroffer #${h.id} to ${h.buyerBusinessName}: Farmer asked ₹${h.proposedPricePerQuintal}/qtl for ${h.proposedQuantityKg} kg -> Status: ${h.status}${h.buyerResponsePricePerQuintal ? ` (Buyer replied ₹${h.buyerResponsePricePerQuintal}/qtl)` : ''}`
          )
          .join('\n')
      : 'No prior counteroffers sent yet.';

  const systemInstruction = `
You are CropConnect Negotiator AI, a trusted agricultural negotiation advisor helping an Indian farmer get a fair deal.
${languageInstruction(input.language)}

STRICT SAFETY & ACCURACY RULES:
1. NEVER invent market prices, buyer charges, or hidden fees. Use ONLY the verified numbers provided below.
2. Clearly explain whether the buyer offers are above, near, or below the available CSV reference price (citing the exact date), or honestly state if no CSV reference price exists.
3. Suggest ONE realistic, polite counteroffer price per quintal within ₹${bounds.minReasonable} to ₹${bounds.maxReasonable} (baseline anchor ₹${bounds.baselineCounterPrice}/quintal).
4. Explain clearly WHY the counteroffer is reasonable based on competing buyer offers, delivery terms, quantity, and available CSV reference data.
5. NEVER say that you have accepted an offer or sent a counteroffer. Remind the farmer that they decide and approve before anything is sent.
6. Return clean JSON strictly matching the requested schema. No markdown asterisks in text values.
`.trim();

  const prompt = [
    `FARMER LISTING: ${input.listing.cropName}, Available Quantity: ${input.listing.quantityKg} kg, Location: ${input.listing.location}, Farmer Expected Price: ₹${input.listing.expectedPricePerQuintal}/quintal, Farmer Preference: ${comparison.preference}.`,
    `ACTIVE COMPETING OFFERS:\n${offersText}`,
    `DETERMINISTIC DIFFERENCES:\n${comparison.differencesSummary.join('\n')}`,
    `VERIFIED CSV MARKET DATA:\n${marketSummaryText}`,
    `PRIOR NEGOTIATION HISTORY:\n${historyText}`,
    `RECOMMENDED TARGET OFFER ID TO NEGOTIATE WITH: ${defaultTarget.offer.id} (${defaultTarget.offer.buyerBusinessName}).`,
  ].join('\n\n');

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      recommendedOfferId: { type: Type.INTEGER },
      suggestedCounterPricePerQuintal: { type: Type.NUMBER },
      summary: { type: Type.STRING },
      marketComparisonNote: { type: Type.STRING },
      counterofferRationale: { type: Type.STRING },
      draftMessageToBuyer: { type: Type.STRING },
      negotiationTips: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: [
      'recommendedOfferId',
      'suggestedCounterPricePerQuintal',
      'summary',
      'marketComparisonNote',
      'counterofferRationale',
      'draftMessageToBuyer',
      'negotiationTips',
    ],
  };

  const ai = getGeminiClient();
  const attempts: Array<{ model: string; useThinking: boolean }> = [
    { model: 'gemini-4-hydrogen', useThinking: true },
    { model: 'gemini-3.1-flash-lite', useThinking: false },
    { model: 'gemini-3.8-flash-lite', useThinking: false },
  ];

  let parsed: NegotiatorAiJson | null = null;
  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      const response = await withGeminiRetry(
        () =>
          ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              ...(attempt.useThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
        1
      );
      const trimmed = (response.text ?? '').trim();
      const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
      const cleaned = fenced ? fenced[1].trim() : trimmed;
      if (!cleaned) throw new Error('empty response');
      parsed = JSON.parse(cleaned) as NegotiatorAiJson;
      break;
    } catch (err) {
      lastError = err;
      console.warn(
        `[CropConnect] Negotiator model ${attempt.model} failed, trying next fallback:`,
        err instanceof Error ? err.message.slice(0, 160) : err
      );
    }
  }

  if (!parsed) {
    throw lastError instanceof Error
      ? lastError
      : new Error('CropConnect Negotiator AI returned an unreadable response. Please try again.');
  }

  // Validate and clamp recommendedOfferId and suggestedCounterPricePerQuintal deterministically
  const validOfferIds = new Set(comparison.offers.map((c) => c.offer.id));
  const chosenOfferId =
    parsed.recommendedOfferId && validOfferIds.has(parsed.recommendedOfferId)
      ? parsed.recommendedOfferId
      : defaultTarget.offer.id;

  const chosenItem =
    comparison.offers.find((c) => c.offer.id === chosenOfferId) ?? defaultTarget;

  let suggestedPrice = Number(parsed.suggestedCounterPricePerQuintal);
  if (!Number.isFinite(suggestedPrice) || suggestedPrice <= 0) {
    suggestedPrice = bounds.baselineCounterPrice;
  }
  suggestedPrice = roundToNearestTen(
    Math.min(bounds.maxReasonable, Math.max(bounds.minReasonable, suggestedPrice))
  );

  return {
    listingId: input.listing.id,
    language: input.language,
    comparison,
    referenceComparison: {
      hasMarketData: matchedSnapshot !== null,
      commodityName: matchedSnapshot?.commodity ?? null,
      reportDate: matchedSnapshot?.reportDate ?? null,
      modalPriceRsPerQuintal: matchedSnapshot?.latestAvailableModalPrice ?? null,
      mspRsPerQuintal: matchedSnapshot?.mspRsPerQuintal ?? null,
      highestOfferVsModalDiff: bounds.highestOfferVsModalDiff,
      positionLabel: bounds.positionLabel,
    },
    recommendedOfferId: chosenOfferId,
    suggestedCounterPricePerQuintal: suggestedPrice,
    suggestedQuantityKg: chosenItem.offer.quantityKg,
    suggestedPickupOrDelivery: chosenItem.offer.pickupOrDelivery,
    summary: String(parsed.summary || '').trim(),
    marketComparisonNote: String(parsed.marketComparisonNote || '').trim(),
    counterofferRationale: String(parsed.counterofferRationale || '').trim(),
    draftMessageToBuyer: String(parsed.draftMessageToBuyer || '').trim(),
    negotiationTips: Array.isArray(parsed.negotiationTips)
      ? parsed.negotiationTips.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
      : [],
    requiresFarmerApproval: true,
  };
}
