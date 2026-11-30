import type {
  BuyerOffer,
  CommodityMarketSnapshot,
  ComparedOfferItem,
  CropListing,
  FarmerOfferPreference,
  OfferComparisonResult,
} from '../../shared/types.ts';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const DELIVERY_CONVENIENCE_SCORE: Record<BuyerOffer['pickupOrDelivery'], number> = {
  farm_pickup: 1.0,
  shared_transport: 0.65,
  market_delivery: 0.35,
};

const DELIVERY_HUMAN_LABEL: Record<BuyerOffer['pickupOrDelivery'], string> = {
  farm_pickup: 'Buyer picks up from farm',
  shared_transport: 'Shared transport between farmer and buyer',
  market_delivery: 'Farmer delivers to market / hub',
};

export function calculateOfferTotalInr(
  offeredPricePerQuintal: number,
  quantityKg: number
): number {
  return round2((quantityKg / 100) * offeredPricePerQuintal);
}

export function isOfferExpired(validUntil: string | null, referenceDate = new Date()): boolean {
  if (!validUntil) return false;
  const trimmed = validUntil.trim();
  if (!trimmed) return false;
  // Treat YYYY-MM-DD as end of that UTC day
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999Z`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < referenceDate.getTime();
}

/**
 * Deterministic backend offer comparison engine.
 * Never invents missing buyer charges, validity dates, or delivery costs.
 */
export function compareListingOffers(input: {
  listing: CropListing;
  offers: BuyerOffer[];
  preference?: FarmerOfferPreference;
  marketReference?: CommodityMarketSnapshot | null;
  now?: Date;
}): OfferComparisonResult {
  const preference: FarmerOfferPreference = input.preference ?? 'balanced';
  const now = input.now ?? new Date();
  const activeOffers = input.offers.filter((o) => o.status === 'pending' || o.status === 'accepted');

  if (activeOffers.length === 0) {
    return {
      listing: input.listing,
      preference,
      comparedAt: now.toISOString(),
      totalActiveOffers: 0,
      highestPricePerQuintal: null,
      lowestPricePerQuintal: null,
      priceSpreadPerQuintal: null,
      highestPriceOfferId: null,
      bestMatchingOfferId: null,
      marketReference: input.marketReference ?? null,
      differencesSummary: [],
      offers: [],
    };
  }

  const prices = activeOffers.map((o) => o.offeredPricePerQuintal);
  const highestPricePerQuintal = Math.max(...prices);
  const lowestPricePerQuintal = Math.min(...prices);
  const priceSpreadPerQuintal = round2(highestPricePerQuintal - lowestPricePerQuintal);

  const totals = activeOffers.map((o) =>
    calculateOfferTotalInr(o.offeredPricePerQuintal, o.quantityKg)
  );
  const highestTotalInr = Math.max(...totals);

  // Pick highest price offer (tie-break: higher total payout, then farm pickup, then earlier id)
  const sortedByPrice = [...activeOffers].sort((a, b) => {
    if (b.offeredPricePerQuintal !== a.offeredPricePerQuintal) {
      return b.offeredPricePerQuintal - a.offeredPricePerQuintal;
    }
    const totDiff =
      calculateOfferTotalInr(b.offeredPricePerQuintal, b.quantityKg) -
      calculateOfferTotalInr(a.offeredPricePerQuintal, a.quantityKg);
    if (totDiff !== 0) return totDiff;
    return (
      DELIVERY_CONVENIENCE_SCORE[b.pickupOrDelivery] -
      DELIVERY_CONVENIENCE_SCORE[a.pickupOrDelivery]
    );
  });
  const highestPriceOfferId = sortedByPrice[0].id;

  const weights: Record<
    FarmerOfferPreference,
    { price: number; payout: number; delivery: number; quantity: number }
  > = {
    balanced: { price: 0.4, payout: 0.2, delivery: 0.25, quantity: 0.15 },
    highest_payout: { price: 0.45, payout: 0.4, delivery: 0.05, quantity: 0.1 },
    farm_pickup: { price: 0.25, payout: 0.1, delivery: 0.55, quantity: 0.1 },
    full_quantity: { price: 0.25, payout: 0.15, delivery: 0.15, quantity: 0.45 },
  };
  const w = weights[preference];

  const scored = activeOffers.map((offer) => {
    const totalOfferedAmountInr = calculateOfferTotalInr(
      offer.offeredPricePerQuintal,
      offer.quantityKg
    );
    const additionalChargesInr =
      offer.additionalChargesInr !== null && Number.isFinite(offer.additionalChargesInr)
        ? round2(offer.additionalChargesInr)
        : null;
    // Net amount is only computed when buyer explicitly supplied additional charges
    const netPayableAmountInr =
      additionalChargesInr !== null ? round2(totalOfferedAmountInr + additionalChargesInr) : null;

    const quantityCoverageRatio = Math.min(1, offer.quantityKg / Math.max(1, input.listing.quantityKg));
    const quantityCoveragePercent = round1(quantityCoverageRatio * 100);
    const isFullQuantityMatch = offer.quantityKg >= input.listing.quantityKg;
    const expired = isOfferExpired(offer.validUntil, now);

    const priceNorm = highestPricePerQuintal > 0 ? offer.offeredPricePerQuintal / highestPricePerQuintal : 0;
    const effectiveTotal = netPayableAmountInr ?? totalOfferedAmountInr;
    const payoutNorm = highestTotalInr > 0 ? Math.min(1.1, effectiveTotal / highestTotalInr) : 0;
    const deliveryNorm = DELIVERY_CONVENIENCE_SCORE[offer.pickupOrDelivery];

    // Small transparent penalty only if expired; never invent unknown charges
    const expiryPenalty = expired ? -0.35 : 0;
    const score =
      priceNorm * w.price +
      payoutNorm * w.payout +
      deliveryNorm * w.delivery +
      quantityCoverageRatio * w.quantity +
      expiryPenalty;

    const importantConditions: string[] = [DELIVERY_HUMAN_LABEL[offer.pickupOrDelivery]];
    if (!isFullQuantityMatch) {
      importantConditions.push(
        `Partial quantity: requests ${offer.quantityKg} kg of ${input.listing.quantityKg} kg (${quantityCoveragePercent}%)`
      );
    } else {
      importantConditions.push(`Covers full listed quantity (${offer.quantityKg} kg)`);
    }
    if (additionalChargesInr !== null) {
      importantConditions.push(
        additionalChargesInr === 0
          ? 'Buyer confirmed ₹0 additional charges'
          : `Stated additional charges: ₹${additionalChargesInr.toLocaleString('en-IN')}`
      );
    } else {
      importantConditions.push('Additional charges not specified by buyer');
    }
    if (offer.validUntil) {
      importantConditions.push(
        expired
          ? `Offer expired on ${offer.validUntil}`
          : `Offer valid until ${offer.validUntil}`
      );
    } else {
      importantConditions.push('Offer validity period not specified');
    }
    if (offer.deliveryNotes.trim()) {
      importantConditions.push(`Buyer note: ${offer.deliveryNotes.trim()}`);
    }

    const matchReasons: string[] = [];
    if (offer.id === highestPriceOfferId) {
      matchReasons.push('Highest price per quintal');
    }
    if (offer.pickupOrDelivery === 'farm_pickup') {
      matchReasons.push('Includes farm pickup');
    }
    if (isFullQuantityMatch) {
      matchReasons.push('Purchases entire crop quantity');
    }
    if (offer.offeredPricePerQuintal >= input.listing.expectedPricePerQuintal) {
      matchReasons.push('Meets or exceeds expected price');
    }
    if (expired) {
      matchReasons.push('Validity date has passed');
    }

    return {
      offer,
      score,
      totalOfferedAmountInr,
      additionalChargesInr,
      netPayableAmountInr,
      quantityCoveragePercent,
      isFullQuantityMatch,
      diffFromHighestPerQuintal: round2(offer.offeredPricePerQuintal - highestPricePerQuintal),
      diffFromHighestTotalInr: round2(totalOfferedAmountInr - highestTotalInr),
      diffFromExpectedPerQuintal: round2(
        offer.offeredPricePerQuintal - input.listing.expectedPricePerQuintal
      ),
      isExpired: expired,
      matchReasons,
      importantConditions,
    };
  });

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-6) return b.score - a.score;
    if (b.offer.offeredPricePerQuintal !== a.offer.offeredPricePerQuintal) {
      return b.offer.offeredPricePerQuintal - a.offer.offeredPricePerQuintal;
    }
    return a.offer.id - b.offer.id;
  });

  const bestMatchingOfferId = scored[0].offer.id;

  const comparedItems: ComparedOfferItem[] = scored.map((item, idx) => ({
    offer: item.offer,
    totalOfferedAmountInr: item.totalOfferedAmountInr,
    additionalChargesInr: item.additionalChargesInr,
    netPayableAmountInr: item.netPayableAmountInr,
    quantityCoveragePercent: item.quantityCoveragePercent,
    isFullQuantityMatch: item.isFullQuantityMatch,
    diffFromHighestPerQuintal: item.diffFromHighestPerQuintal,
    diffFromHighestTotalInr: item.diffFromHighestTotalInr,
    diffFromExpectedPerQuintal: item.diffFromExpectedPerQuintal,
    isExpired: item.isExpired,
    isHighestPrice: item.offer.id === highestPriceOfferId,
    isBestMatch: item.offer.id === bestMatchingOfferId,
    preferenceRank: idx + 1,
    matchReasons: item.matchReasons,
    importantConditions: item.importantConditions,
  }));

  const differencesSummary: string[] = [];
  if (comparedItems.length > 1) {
    const highestOffer = comparedItems.find((c) => c.isHighestPrice)!;
    const lowestOffer = [...comparedItems].sort(
      (a, b) => a.offer.offeredPricePerQuintal - b.offer.offeredPricePerQuintal
    )[0];
    if (priceSpreadPerQuintal > 0) {
      differencesSummary.push(
        `Price spread of ₹${priceSpreadPerQuintal.toLocaleString('en-IN')}/quintal between ${highestOffer.offer.buyerBusinessName} (₹${highestOffer.offer.offeredPricePerQuintal.toLocaleString('en-IN')}) and ${lowestOffer.offer.buyerBusinessName} (₹${lowestOffer.offer.offeredPricePerQuintal.toLocaleString('en-IN')}).`
      );
    } else {
      differencesSummary.push(
        `All ${comparedItems.length} buyers offered the same unit price of ₹${highestPricePerQuintal.toLocaleString('en-IN')}/quintal.`
      );
    }

    const bestMatch = comparedItems[0];
    if (bestMatch.offer.id !== highestPriceOfferId) {
      differencesSummary.push(
        `${bestMatch.offer.buyerBusinessName} ranks #1 for "${preference.replace('_', ' ')}" even though ${highestOffer.offer.buyerBusinessName} has a higher unit price, due to delivery/quantity conditions.`
      );
    }

    const farmPickupBuyers = comparedItems.filter((c) => c.offer.pickupOrDelivery === 'farm_pickup');
    const marketDeliveryBuyers = comparedItems.filter(
      (c) => c.offer.pickupOrDelivery === 'market_delivery'
    );
    if (farmPickupBuyers.length > 0 && marketDeliveryBuyers.length > 0) {
      differencesSummary.push(
        `${farmPickupBuyers.length} buyer(s) offer farm pickup while ${marketDeliveryBuyers.length} require market delivery.`
      );
    }

    const partialBuyers = comparedItems.filter((c) => !c.isFullQuantityMatch);
    if (partialBuyers.length > 0) {
      differencesSummary.push(
        `${partialBuyers.length} buyer(s) requested less than the full ${input.listing.quantityKg} kg available.`
      );
    }
  } else {
    differencesSummary.push(
      `1 active offer received from ${comparedItems[0].offer.buyerBusinessName} at ₹${comparedItems[0].offer.offeredPricePerQuintal.toLocaleString('en-IN')}/quintal (total ₹${comparedItems[0].totalOfferedAmountInr.toLocaleString('en-IN')}).`
    );
  }

  return {
    listing: input.listing,
    preference,
    comparedAt: now.toISOString(),
    totalActiveOffers: comparedItems.length,
    highestPricePerQuintal,
    lowestPricePerQuintal,
    priceSpreadPerQuintal,
    highestPriceOfferId,
    bestMatchingOfferId,
    marketReference: input.marketReference ?? null,
    differencesSummary,
    offers: comparedItems,
  };
}
