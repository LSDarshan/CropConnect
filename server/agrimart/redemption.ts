import type {
  AgriMartCheckoutQuote,
  AgriMartMarketplaceSettings,
} from '../../shared/types.ts';

export function roundInr(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateEquivalentDiscountInr(
  points: number,
  settings: Pick<AgriMartMarketplaceSettings, 'pointsPerUnit' | 'discountInrPerUnit'>
): number {
  if (!Number.isFinite(points) || points <= 0) return 0;
  if (settings.pointsPerUnit <= 0 || settings.discountInrPerUnit <= 0) return 0;
  return roundInr((Math.floor(points) / settings.pointsPerUnit) * settings.discountInrPerUnit);
}

/**
 * Computes a deterministic backend-authoritative checkout quote for AgriMart.
 * Never trusts discount or total values from the client.
 */
export function computeAgriMartCheckoutQuote(input: {
  subtotalInr: number;
  availablePoints: number;
  requestedPoints: number;
  productMaxPointsSum?: number | null;
  settings: AgriMartMarketplaceSettings;
}): AgriMartCheckoutQuote {
  const subtotalInr = roundInr(Math.max(0, input.subtotalInr));
  const availablePoints = Math.max(0, Math.floor(input.availablePoints));
  const deliveryChargesInr =
    subtotalInr > 0 && subtotalInr < input.settings.freeDeliveryThresholdInr
      ? roundInr(input.settings.deliveryChargeInr)
      : 0;

  const maxAllowedByPercent = roundInr(
    (subtotalInr * Math.max(0, Math.min(100, input.settings.maxDiscountPercent))) / 100
  );
  // Reward discount can never exceed product subtotal so final payable never becomes negative
  const maxAllowedDiscountInr = roundInr(Math.min(subtotalInr, maxAllowedByPercent));

  const maxPointsByPolicy =
    input.settings.discountInrPerUnit > 0
      ? Math.floor(
          (maxAllowedDiscountInr / input.settings.discountInrPerUnit) * input.settings.pointsPerUnit
        )
      : 0;

  let maxRedeemablePointsForCart = Math.min(availablePoints, maxPointsByPolicy);
  if (
    typeof input.productMaxPointsSum === 'number' &&
    Number.isFinite(input.productMaxPointsSum) &&
    input.productMaxPointsSum >= 0
  ) {
    maxRedeemablePointsForCart = Math.min(
      maxRedeemablePointsForCart,
      Math.floor(input.productMaxPointsSum)
    );
  }
  maxRedeemablePointsForCart = Math.max(0, maxRedeemablePointsForCart);

  const requestedRaw = Number(input.requestedPoints);
  if (!Number.isFinite(requestedRaw) || requestedRaw < 0 || !Number.isInteger(requestedRaw)) {
    return {
      subtotalInr,
      deliveryChargesInr,
      freeDeliveryThresholdInr: input.settings.freeDeliveryThresholdInr,
      availablePoints,
      requestedPoints: 0,
      appliedPoints: 0,
      minRedeemPoints: input.settings.minRedeemPoints,
      maxAllowedDiscountInr,
      maxRedeemablePointsForCart,
      rewardDiscountInr: 0,
      finalPayableInr: roundInr(subtotalInr + deliveryChargesInr),
      validationError: 'Reward points to redeem must be a whole number zero or greater.',
    };
  }

  const requestedPoints = requestedRaw;
  let validationError: string | null = null;
  let appliedPoints = requestedPoints;

  if (subtotalInr <= 0 && requestedPoints > 0) {
    validationError = 'Your cart is empty. Add products before redeeming reward points.';
    appliedPoints = 0;
  } else if (requestedPoints > availablePoints) {
    validationError = `You only have ${availablePoints} reward points available.`;
    appliedPoints = 0;
  } else if (requestedPoints > 0 && requestedPoints < input.settings.minRedeemPoints) {
    validationError = `Minimum redemption is ${input.settings.minRedeemPoints} reward points.`;
    appliedPoints = 0;
  } else if (requestedPoints > maxRedeemablePointsForCart) {
    validationError = `Maximum redeemable points for this order is ${maxRedeemablePointsForCart} points (up to ${input.settings.maxDiscountPercent}% product discount).`;
    appliedPoints = 0;
  }

  const rawDiscount = calculateEquivalentDiscountInr(appliedPoints, input.settings);
  const rewardDiscountInr = roundInr(Math.min(maxAllowedDiscountInr, rawDiscount));
  const finalPayableInr = roundInr(Math.max(0, subtotalInr + deliveryChargesInr - rewardDiscountInr));

  return {
    subtotalInr,
    deliveryChargesInr,
    freeDeliveryThresholdInr: input.settings.freeDeliveryThresholdInr,
    availablePoints,
    requestedPoints,
    appliedPoints,
    minRedeemPoints: input.settings.minRedeemPoints,
    maxAllowedDiscountInr,
    maxRedeemablePointsForCart,
    rewardDiscountInr,
    finalPayableInr,
    validationError,
  };
}
