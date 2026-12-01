export type LanguageCode = 'kn-IN' | 'hi-IN' | 'en-IN';

export type UserRole = 'farmer' | 'buyer';

export type CropListingStatus = 'open' | 'accepted' | 'completed' | 'cancelled';

export type BuyerOfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';

export type PickupOrDelivery = 'farm_pickup' | 'market_delivery' | 'shared_transport';

export type SaleStatus = 'confirmed' | 'completed' | 'cancelled';

export type RewardActionType =
  | 'registration'
  | 'crop_listing'
  | 'completed_sale'
  | 'feedback';

export interface MarketPriceRecord {
  id: number;
  reportDate: string;
  priceDate: string;
  commodityGroup: string;
  commodity: string;
  mspRsPerQuintal: number | null;
  modalPriceRsPerQuintal: number | null;
  arrivalMetricTonnes: number | null;
  priceUnit: string;
  arrivalUnit: string;
  sourceReport: string;
}

export interface CommodityMarketSnapshot {
  commodity: string;
  commodityGroup: string;
  reportDate: string;
  sourceReport: string;
  priceUnit: string;
  arrivalUnit: string;
  mspRsPerQuintal: number | null;
  latestRecord: MarketPriceRecord;
  latestAvailableModalPrice: number | null;
  latestAvailableModalPriceDate: string | null;
  latestAvailableArrival: number | null;
  history: MarketPriceRecord[];
}

export interface MarketDatasetSummary {
  totalRecords: number;
  totalCommodities: number;
  commodityGroups: Array<{ group: string; commodityCount: number }>;
  reportDate: string | null;
  priceDates: string[];
  sourceReport: string | null;
  missingMspCommodities: string[];
  missingModalPriceEntries: Array<{ commodity: string; priceDate: string }>;
}

export interface FarmerProfile {
  village: string;
  district: string;
  state: string;
  farmSizeAcres: number | null;
  primaryCrops: string;
}

export interface BuyerProfile {
  businessName: string;
  businessType: string;
  city: string;
  district: string;
  state: string;
  verified: boolean;
}

export interface AuthUser {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  isAdmin?: boolean;
  preferredLanguage: LanguageCode;
  farmerProfile?: FarmerProfile;
  buyerProfile?: BuyerProfile;
}

export interface CropImage {
  id: number;
  listingId: number;
  filePath: string;
  mimeType: string;
  fileSizeBytes: number;
  isPrimary: boolean;
}

export interface CropListing {
  id: number;
  farmerId: number;
  farmerName: string;
  farmerVillage: string;
  farmerDistrict: string;
  cropName: string;
  commodityMatch: string | null;
  quantityKg: number;
  quantityDisplay: string;
  location: string;
  expectedPricePerQuintal: number;
  description: string;
  status: CropListingStatus;
  createdAt: string;
  updatedAt: string;
  images: CropImage[];
  offerCount: number;
  highestOfferPrice: number | null;
}

export type BuyerResponseStatus =
  | 'submitted'
  | 'counter_pending'
  | 'counter_accepted'
  | 'counter_rejected'
  | 'revised';

export type PaymentStatus = 'pending' | 'paid' | 'failed';

export type FarmerOfferPreference =
  | 'balanced'
  | 'highest_payout'
  | 'farm_pickup'
  | 'full_quantity';

export type NegotiationCounterofferStatus =
  | 'draft'
  | 'sent'
  | 'buyer_accepted'
  | 'buyer_rejected'
  | 'buyer_countered'
  | 'expired'
  | 'cancelled';

export type ReportPeriodType = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface BuyerOffer {
  id: number;
  listingId: number;
  buyerId: number;
  buyerName: string;
  buyerBusinessName: string;
  buyerBusinessType: string;
  buyerCity: string;
  offeredPricePerQuintal: number;
  quantityKg: number;
  pickupOrDelivery: PickupOrDelivery;
  deliveryNotes: string;
  additionalChargesInr: number | null;
  validUntil: string | null;
  buyerResponseStatus: BuyerResponseStatus;
  status: BuyerOfferStatus;
  createdAt: string;
  updatedAt: string;
  // Listing context when viewed by buyer
  listingCropName?: string;
  listingLocation?: string;
  listingQuantityKg?: number;
  listingExpectedPrice?: number;
  listingStatus?: CropListingStatus;
  farmerName?: string;
}

export interface SaleRecord {
  id: number;
  transactionCode: string;
  listingId: number;
  offerId: number;
  farmerId: number;
  farmerName: string;
  farmerVillage?: string;
  farmerDistrict?: string;
  farmerPhone?: string | null;
  buyerId: number;
  buyerName: string;
  buyerBusinessName: string;
  buyerBusinessType?: string;
  buyerCity?: string;
  cropName: string;
  location: string;
  finalPricePerQuintal: number;
  quantityKg: number;
  subtotalInr: number;
  additionalChargesInr: number;
  totalAmountInr: number;
  pickupOrDelivery: PickupOrDelivery;
  status: SaleStatus;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  invoiceId?: number | null;
  invoiceNumber?: string | null;
}

export interface ComparedOfferItem {
  offer: BuyerOffer;
  totalOfferedAmountInr: number;
  additionalChargesInr: number | null;
  netPayableAmountInr: number | null;
  quantityCoveragePercent: number;
  isFullQuantityMatch: boolean;
  diffFromHighestPerQuintal: number;
  diffFromHighestTotalInr: number;
  diffFromExpectedPerQuintal: number;
  isExpired: boolean;
  isHighestPrice: boolean;
  isBestMatch: boolean;
  preferenceRank: number;
  matchReasons: string[];
  importantConditions: string[];
}

export interface OfferComparisonResult {
  listing: CropListing;
  preference: FarmerOfferPreference;
  comparedAt: string;
  totalActiveOffers: number;
  highestPricePerQuintal: number | null;
  lowestPricePerQuintal: number | null;
  priceSpreadPerQuintal: number | null;
  highestPriceOfferId: number | null;
  bestMatchingOfferId: number | null;
  marketReference: CommodityMarketSnapshot | null;
  differencesSummary: string[];
  offers: ComparedOfferItem[];
}

export interface NegotiationCounteroffer {
  id: number;
  offerId: number;
  listingId: number;
  farmerId: number;
  farmerName: string;
  buyerId: number;
  buyerName: string;
  buyerBusinessName: string;
  cropName: string;
  listingLocation: string;
  originalPricePerQuintal: number;
  originalQuantityKg: number;
  proposedPricePerQuintal: number;
  proposedQuantityKg: number;
  pickupOrDelivery: PickupOrDelivery;
  message: string;
  aiSuggestedPricePerQuintal: number | null;
  aiRationale: string | null;
  status: NegotiationCounterofferStatus;
  buyerResponsePricePerQuintal: number | null;
  buyerResponseQuantityKg: number | null;
  buyerResponseNote: string | null;
  createdAt: string;
  updatedAt: string;
  respondedAt: string | null;
}

export interface NegotiatorAnalysisResult {
  listingId: number;
  language: LanguageCode;
  comparison: OfferComparisonResult;
  referenceComparison: {
    hasMarketData: boolean;
    commodityName: string | null;
    reportDate: string | null;
    modalPriceRsPerQuintal: number | null;
    mspRsPerQuintal: number | null;
    highestOfferVsModalDiff: number | null;
    positionLabel: 'above_reference' | 'below_reference' | 'near_reference' | 'unavailable';
  };
  recommendedOfferId: number;
  suggestedCounterPricePerQuintal: number;
  suggestedQuantityKg: number;
  suggestedPickupOrDelivery: PickupOrDelivery;
  summary: string;
  marketComparisonNote: string;
  counterofferRationale: string;
  draftMessageToBuyer: string;
  negotiationTips: string[];
  requiresFarmerApproval: true;
}

export interface SmartInvoiceRecord {
  id: number;
  invoiceNumber: string;
  version: number;
  saleId: number;
  transactionCode: string;
  farmerId: number;
  farmerName: string;
  farmerLocation: string;
  farmerContact: string | null;
  buyerId: number;
  buyerName: string;
  buyerBusinessName: string;
  buyerCity: string;
  cropName: string;
  quantityKg: number;
  unitLabel: string;
  agreedPricePerQuintal: number;
  subtotalInr: number;
  additionalChargesInr: number;
  finalPayableInr: number;
  pickupOrDelivery: PickupOrDelivery;
  saleStatus: SaleStatus;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  isGstInvoice: false;
  generatedAt: string;
  updatedAt: string;
}

export interface TransactionReportCropRow {
  cropName: string;
  transactionCount: number;
  totalQuantityKg: number;
  totalValueInr: number;
  averagePricePerQuintal: number;
}

export interface TransactionReportCounterpartyRow {
  counterpartyId: number;
  counterpartyName: string;
  transactionCount: number;
  totalQuantityKg: number;
  totalValueInr: number;
}

export interface TransactionReportAnomaly {
  code: string;
  severity: 'info' | 'warning';
  title: string;
  detail: string;
  relatedSaleIds: number[];
}

export interface TransactionReportSummary {
  role: UserRole;
  userName: string;
  periodType: ReportPeriodType;
  startDate: string;
  endDate: string;
  generatedAt: string;
  totalTransactions: number;
  totalQuantityKg: number;
  totalValueInr: number;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  paymentSummary: {
    paidCount: number;
    paidAmountInr: number;
    pendingCount: number;
    pendingAmountInr: number;
    failedCount: number;
    failedAmountInr: number;
  };
  cropSummary: TransactionReportCropRow[];
  counterpartySummary: TransactionReportCounterpartyRow[];
  anomalies: TransactionReportAnomaly[];
  transactions: SaleRecord[];
}

export interface TransactionReportRecord {
  id: number;
  userId: number;
  role: UserRole;
  periodType: ReportPeriodType;
  startDate: string;
  endDate: string;
  totalTransactions: number;
  totalQuantityKg: number;
  totalValueInr: number;
  createdAt: string;
}

export interface TransactionIntelligenceResult {
  language: LanguageCode;
  headline: string;
  explanation: string;
  keyPoints: string[];
  anomaliesForReview: string[];
  generatedAt: string;
}

export interface RewardEntry {
  id: number;
  userId: number;
  actionType: RewardActionType;
  referenceId: number | null;
  points: number;
  badgeCode: string | null;
  description: string;
  createdAt: string;
}

export interface RewardsSummary {
  totalPoints: number;
  earnedPoints: number;
  redeemedPoints: number;
  refundedPoints: number;
  equivalentDiscountInr: number;
  badges: Array<{
    code: string;
    unlocked: boolean;
    earnedAt: string | null;
  }>;
  recentRewards: RewardEntry[];
  recentWalletTransactions: AgriMartRewardTransaction[];
}

export interface AppNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface AssistantReply {
  replyText: string;
  language: LanguageCode;
  matchedCommodities: CommodityMarketSnapshot[];
  matchedAgriMartProducts?: AgriMartProduct[];
  suggestedAction?: 'check_price' | 'sell_crop' | 'view_offers' | 'open_agrimart' | null;
}

// --- CropConnect AgriMart Types ---

export type AgriMartOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type AgriMartPaymentMethod = 'cod' | 'points_only';

export type AgriMartPaymentStatus = 'pending' | 'paid' | 'refunded';

export type AgriMartRewardEntryType = 'earned' | 'redeemed' | 'refunded';

export interface AgriMartCategory {
  id: number;
  slug: string;
  nameEn: string;
  nameKn: string;
  nameHi: string;
  descriptionEn: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface AgriMartProduct {
  id: number;
  sku: string;
  categoryId: number;
  categorySlug: string;
  categoryNameEn: string;
  categoryNameKn: string;
  categoryNameHi: string;
  nameEn: string;
  nameKn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionKn: string;
  descriptionHi: string;
  unitLabel: string;
  originalPriceInr: number;
  salePriceInr: number;
  maxRedeemablePoints: number | null;
  stockQuantity: number;
  rating: number | null;
  ratingCount: number;
  imageUrl: string;
  isDemo: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgriMartMarketplaceSettings {
  pointsPerUnit: number;
  discountInrPerUnit: number;
  minRedeemPoints: number;
  maxDiscountPercent: number;
  deliveryChargeInr: number;
  freeDeliveryThresholdInr: number;
  codEnabled: boolean;
  updatedAt: string;
}

export interface AgriMartRewardTransaction {
  id: string;
  entryType: AgriMartRewardEntryType;
  pointsDelta: number;
  discountInr: number;
  orderId: number | null;
  orderNumber: string | null;
  referenceCode: string;
  description: string;
  createdAt: string;
}

export interface AgriMartWalletSummary {
  availablePoints: number;
  equivalentDiscountInr: number;
  totalEarnedPoints: number;
  totalRedeemedPoints: number;
  totalRefundedPoints: number;
  settings: AgriMartMarketplaceSettings;
  transactions: AgriMartRewardTransaction[];
}

export interface AgriMartCartItem {
  id: number;
  productId: number;
  quantity: number;
  product: AgriMartProduct;
  lineSubtotalInr: number;
}

export interface AgriMartCheckoutQuote {
  subtotalInr: number;
  deliveryChargesInr: number;
  freeDeliveryThresholdInr: number;
  availablePoints: number;
  requestedPoints: number;
  appliedPoints: number;
  minRedeemPoints: number;
  maxAllowedDiscountInr: number;
  maxRedeemablePointsForCart: number;
  rewardDiscountInr: number;
  finalPayableInr: number;
  validationError: string | null;
}

export interface AgriMartCartSummary {
  items: AgriMartCartItem[];
  itemCount: number;
  totalQuantity: number;
  quote: AgriMartCheckoutQuote;
}

export interface AgriMartOrderItem {
  id: number;
  orderId: number;
  productId: number;
  productNameEn: string;
  productNameKn: string;
  productNameHi: string;
  unitLabel: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  imageUrl: string;
}

export interface AgriMartOrder {
  id: number;
  orderNumber: string;
  userId: number;
  farmerName: string;
  subtotalInr: number;
  deliveryChargesInr: number;
  pointsRedeemed: number;
  rewardDiscountInr: number;
  finalPayableInr: number;
  paymentMethod: AgriMartPaymentMethod;
  paymentStatus: AgriMartPaymentStatus;
  orderStatus: AgriMartOrderStatus;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  villageOrCity: string;
  district: string;
  pincode: string;
  notes: string;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  items: AgriMartOrderItem[];
}

export interface AgriMartAdminStatus {
  isAdmin: boolean;
  adminConfigured: boolean;
  envPasscodeConfigured: boolean;
}
