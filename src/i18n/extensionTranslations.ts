import type {
  BuyerResponseStatus,
  FarmerOfferPreference,
  LanguageCode,
  NegotiationCounterofferStatus,
  PaymentStatus,
  ReportPeriodType,
} from '../../shared/types';

export interface ExtensionTranslations {
  // Farmer navigation additions
  navCompareOffers: string;
  navNegotiatorAi: string;
  navMyInvoices: string;
  navTransactionHistory: string;
  navMyReports: string;
  // Buyer navigation additions
  buyerTabSubmittedOffers: string;
  buyerTabNegotiations: string;
  buyerTabInvoices: string;
  buyerTabTransactions: string;
  buyerTabReports: string;
  // Offer extra fields
  additionalChargesOptionalLabel: string;
  validUntilOptionalLabel: string;
  notSpecified: string;
  // Feature 1: Intelligent Buyer Offer Comparison
  compareTitle: string;
  compareSubtitle: string;
  selectListingLabel: string;
  preferenceLabel: string;
  preferences: Record<FarmerOfferPreference, string>;
  highestPriceHighlight: string;
  bestMatchHighlight: string;
  differencesHeading: string;
  importantConditionsHeading: string;
  totalOfferedLabel: string;
  additionalChargesLabel: string;
  netPayableLabel: string;
  validityLabel: string;
  responseStatusLabel: string;
  coverageLabel: string;
  openNegotiatorBtn: string;
  noComparableListings: string;
  marketReferenceLabel: string;
  // Feature 2: CropConnect Negotiator AI
  negotiatorTitle: string;
  negotiatorSubtitle: string;
  analyzeOffersBtn: string;
  analyzingNegotiation: string;
  negotiatorSafetyNotice: string;
  marketComparisonHeading: string;
  suggestedCounterHeading: string;
  rationaleHeading: string;
  tipsHeading: string;
  composeCounterTitle: string;
  selectBuyerOfferLabel: string;
  proposedPriceLabel: string;
  proposedQtyLabel: string;
  messageToBuyerLabel: string;
  saveDraftBtn: string;
  updateDraftBtn: string;
  reviewAndSendBtn: string;
  confirmSendTitle: string;
  confirmSendWarning: string;
  confirmSendYes: string;
  cancelCounterBtn: string;
  negotiationHistoryTitle: string;
  noNegotiationsYet: string;
  // Buyer Negotiation Responses
  buyerNegotiationsTitle: string;
  buyerNegotiationsSubtitle: string;
  acceptCounterBtn: string;
  reviseOfferBtn: string;
  declineCounterBtn: string;
  revisedPriceLabel: string;
  revisedQtyLabel: string;
  buyerNoteLabel: string;
  sendRevisedBtn: string;
  farmerProposedLabel: string;
  yourOriginalLabel: string;
  // Feature 3: Smart Invoices
  invoicesTitle: string;
  invoicesSubtitle: string;
  noInvoicesYet: string;
  invoiceNumberLabel: string;
  transactionIdLabel: string;
  subtotalLabel: string;
  finalPayableLabel: string;
  paymentStatusLabel: string;
  paymentRefLabel: string;
  nonGstNotice: string;
  downloadPdfBtn: string;
  downloadingPdf: string;
  explainInvoiceAiBtn: string;
  explainingAi: string;
  updatePaymentBtn: string;
  savePaymentBtn: string;
  paymentRefPlaceholder: string;
  // Feature 4: Transaction History & Reports
  txHistoryTitle: string;
  txHistorySubtitle: string;
  allStatuses: string;
  filterByStatus: string;
  filterByPayment: string;
  viewInvoiceBtn: string;
  cancelSaleBtn: string;
  reportsTitleFarmer: string;
  reportsTitleBuyer: string;
  reportsSubtitle: string;
  periodLabels: Record<ReportPeriodType, string>;
  startDateLabel: string;
  endDateLabel: string;
  generatePdfReportBtn: string;
  generatingReport: string;
  explainActivityAiBtn: string;
  totalTransactionsLabel: string;
  totalQuantityTradedLabel: string;
  totalTradeValueLabel: string;
  paidSummaryLabel: string;
  pendingSummaryLabel: string;
  failedSummaryLabel: string;
  cropSummaryHeading: string;
  buyerSummaryHeading: string;
  farmerSummaryHeading: string;
  anomaliesHeading: string;
  recentReportsHeading: string;
  noReportsYet: string;
  // Status dictionaries
  paymentStatusLabels: Record<PaymentStatus, string>;
  buyerResponseLabels: Record<BuyerResponseStatus, string>;
  counterStatusLabels: Record<NegotiationCounterofferStatus, string>;
}

export const EXTENSION_TRANSLATIONS: Record<LanguageCode, ExtensionTranslations> = {
  'kn-IN': {
    navCompareOffers: 'ಆಫರ್ ಹೋಲಿಸಿ',
    navNegotiatorAi: 'Negotiator AI',
    navMyInvoices: 'ನನ್ನ ಬಿಲ್‌ಗಳು',
    navTransactionHistory: 'ವಹಿವಾಟು ಇತಿಹಾಸ',
    navMyReports: 'ನನ್ನ ವರದಿಗಳು',
    buyerTabSubmittedOffers: 'ಕಳುಹಿಸಿದ ಆಫರ್',
    buyerTabNegotiations: 'ಮಾತುಕತೆ ಉತ್ತರಗಳು',
    buyerTabInvoices: 'ನನ್ನ ಬಿಲ್‌ಗಳು',
    buyerTabTransactions: 'ವಹಿವಾಟು ಇತಿಹಾಸ',
    buyerTabReports: 'ವರದಿ ರಚಿಸಿ',
    additionalChargesOptionalLabel: 'ಹೆಚ್ಚುವರಿ ಶುಲ್ಕಗಳು ₹ (ಐಚ್ಛಿಕ)',
    validUntilOptionalLabel: 'ಆಫರ್ ಮಾನ್ಯತೆ ದಿನಾಂಕ (ಐಚ್ಛಿಕ)',
    notSpecified: 'ನಮೂದಿಸಿಲ್ಲ',
    compareTitle: 'ಖರೀದಿದಾರರ ಆಫರ್ ಹೋಲಿಕೆ',
    compareSubtitle: 'ಬೆಲೆ, ಪ್ರಮಾಣ ಮತ್ತು ಸಾಗಣೆ ನಿಯಮಗಳ ಆಧಾರದಲ್ಲಿ ಎಲ್ಲಾ ಆಫರ್‌ಗಳನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೋಲಿಸಿ.',
    selectListingLabel: 'ಬೆಳೆ ಆಯ್ಕೆಮಾಡಿ',
    preferenceLabel: 'ನಿಮ್ಮ ಆದ್ಯತೆ',
    preferences: {
      balanced: 'ಸಮತೋಲನ (ಉತ್ತಮ ಆಯ್ಕೆ)',
      highest_payout: 'ಅತ್ಯಧಿಕ ಹಣ',
      farm_pickup: 'ಹೊಲದಿಂದಲೇ ಪಿಕಪ್',
      full_quantity: 'ಪೂರ್ತಿ ಬೆಳೆ ಖರೀದಿ',
    },
    highestPriceHighlight: 'ಅತ್ಯಧಿಕ ದರ',
    bestMatchHighlight: 'ನಿಮ್ಮ ಆದ್ಯತೆಗೆ ಉತ್ತಮ',
    differencesHeading: 'ಪ್ರಮುಖ ವ್ಯತ್ಯಾಸಗಳು',
    importantConditionsHeading: 'ಮುಖ್ಯ ನಿಯಮಗಳು',
    totalOfferedLabel: 'ಒಟ್ಟು ಆಫರ್ ಮೊತ್ತ',
    additionalChargesLabel: 'ಹೆಚ್ಚುವರಿ ಶುಲ್ಕ',
    netPayableLabel: 'ನಿವ್ವಳ ಮೊತ್ತ',
    validityLabel: 'ಮಾನ್ಯತೆ',
    responseStatusLabel: 'ಖರೀದಿದಾರರ ಸ್ಥಿತಿ',
    coverageLabel: 'ಪ್ರಮಾಣದ ಭಾಗ',
    openNegotiatorBtn: 'Negotiator AI ನಲ್ಲಿ ಚರ್ಚಿಸಿ',
    noComparableListings: 'ಹೋಲಿಸಲು ಸಕ್ರಿಯ ಖರೀದಿದಾರರ ಆಫರ್‌ಗಳಿರುವ ಬೆಳೆಗಳು ಇನ್ನೂ ಇಲ್ಲ.',
    marketReferenceLabel: 'CSV ಮಾರುಕಟ್ಟೆ ಉಲ್ಲೇಖ ದರ',
    negotiatorTitle: 'CropConnect Negotiator AI',
    negotiatorSubtitle: 'ಮಾರುಕಟ್ಟೆ ದರ ಮತ್ತು ಆಫರ್‌ಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಿ ಸರಿಯಾದ ಪ್ರತಿ-ಆಫರ್ (Counteroffer) ಕಳುಹಿಸಿ.',
    analyzeOffersBtn: 'ಆಫರ್‌ಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಿ',
    analyzingNegotiation: 'Negotiator AI ವಿಶ್ಲೇಷಿಸುತ್ತಿದೆ...',
    negotiatorSafetyNotice: 'AI ಸಲಹೆ ಮಾತ್ರ ನೀಡುತ್ತದೆ. ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಇಲ್ಲದೆ ಯಾವುದೇ ಆಫರ್ ಒಪ್ಪಿಕೊಳ್ಳುವುದಿಲ್ಲ ಅಥವಾ ಕಳುಹಿಸುವುದಿಲ್ಲ.',
    marketComparisonHeading: 'ಮಾರುಕಟ್ಟೆ ದರದೊಂದಿಗೆ ಹೋಲಿಕೆ',
    suggestedCounterHeading: 'ಸೂಚಿಸಿದ ಪ್ರತಿ-ಆಫರ್ ದರ',
    rationaleHeading: 'ಈ ದರವನ್ನು ಏಕೆ ಸೂಚಿಸಲಾಗಿದೆ',
    tipsHeading: 'ಮಾತುಕತೆ ಸಲಹೆಗಳು',
    composeCounterTitle: 'ಪ್ರತಿ-ಆಫರ್ ತಿದ್ದುಪಡಿ ಮಾಡಿ ಮತ್ತು ಕಳುಹಿಸಿ',
    selectBuyerOfferLabel: 'ಯಾವ ಖರೀದಿದಾರರಿಗೆ ಕಳುಹಿಸಬೇಕು',
    proposedPriceLabel: 'ನಿಮ್ಮ ಪ್ರತಿ-ಆಫರ್ ಬೆಲೆ (₹ / ಕ್ವಿಂಟಲ್)',
    proposedQtyLabel: 'ಪ್ರಮಾಣ (ಕೆಜಿ)',
    messageToBuyerLabel: 'ಖರೀದಿದಾರರಿಗೆ ಸಂದೇಶ',
    saveDraftBtn: 'ಡ್ರಾಫ್ಟ್ ಉಳಿಸಿ',
    updateDraftBtn: 'ಡ್ರಾಫ್ಟ್ ನವೀಕರಿಸಿ',
    reviewAndSendBtn: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಕಳುಹಿಸಿ',
    confirmSendTitle: 'ಪ್ರತಿ-ಆಫರ್ ಕಳುಹಿಸಲು ದೃಢೀಕರಿಸಿ',
    confirmSendWarning: 'ನಿಮ್ಮ ಒಪ್ಪಿಗೆಯ ನಂತರ ಈ ಪ್ರತಿ-ಆಫರ್ ಖರೀದಿದಾರರಿಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.',
    confirmSendYes: 'ಹೌದು, ಪ್ರತಿ-ಆಫರ್ ಕಳುಹಿಸಿ',
    cancelCounterBtn: 'ರದ್ದುಮಾಡಿ',
    negotiationHistoryTitle: 'ಮಾತುಕತೆ ಇತಿಹಾಸ',
    noNegotiationsYet: 'ಇನ್ನೂ ಯಾವುದೇ ಪ್ರತಿ-ಆಫರ್ ಕಳುಹಿಸಿಲ್ಲ.',
    buyerNegotiationsTitle: 'ರೈತರ ಪ್ರತಿ-ಆಫರ್‌ಗಳು',
    buyerNegotiationsSubtitle: 'ರೈತರು ಕಳುಹಿಸಿದ ಪ್ರತಿ-ಆಫರ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ — ಒಪ್ಪಿಕೊಳ್ಳಿ, ಪರಿಷ್ಕರಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ.',
    acceptCounterBtn: 'ಪ್ರತಿ-ಆಫರ್ ಒಪ್ಪಿ ಮತ್ತು ಮಾರಾಟ ಪಕ್ಕಾ ಮಾಡಿ',
    reviseOfferBtn: 'ಪರಿಷ್ಕೃತ ದರ ಕಳುಹಿಸಿ',
    declineCounterBtn: 'ತಿರಸ್ಕರಿಸಿ',
    revisedPriceLabel: 'ನಿಮ್ಮ ಪರಿಷ್ಕೃತ ಬೆಲೆ (₹ / ಕ್ವಿಂಟಲ್)',
    revisedQtyLabel: 'ಪ್ರಮಾಣ (ಕೆಜಿ)',
    buyerNoteLabel: 'ರೈತರಿಗೆ ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)',
    sendRevisedBtn: 'ಪರಿಷ್ಕೃತ ಆಫರ್ ಕಳುಹಿಸಿ',
    farmerProposedLabel: 'ರೈತರು ಕೇಳಿದ ದರ',
    yourOriginalLabel: 'ನಿಮ್ಮ ಹಿಂದಿನ ದರ',
    invoicesTitle: 'CropConnect Smart Invoice',
    invoicesSubtitle: 'ದೃಢಪಟ್ಟ ಮಾರಾಟಗಳ ಸ್ವಯಂಚಾಲಿತ PDF ಬಿಲ್‌ಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
    noInvoicesYet: 'ಇನ್ನೂ ಯಾವುದೇ ಬಿಲ್ ಸಿದ್ಧವಾಗಿಲ್ಲ. ಆಫರ್ ಒಪ್ಪಿಕೊಂಡ ತಕ್ಷಣ ಬಿಲ್ ತಯಾರಾಗುತ್ತದೆ.',
    invoiceNumberLabel: 'ಬಿಲ್ ಸಂಖ್ಯೆ',
    transactionIdLabel: 'ವಹಿವಾಟು ID',
    subtotalLabel: 'ಉಪ-ಮೊತ್ತ',
    finalPayableLabel: 'ಅಂತಿಮ ಪಾವತಿ ಮೊತ್ತ',
    paymentStatusLabel: 'ಪಾವತಿ ಸ್ಥಿತಿ',
    paymentRefLabel: 'ಪಾವತಿ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ',
    nonGstNotice: 'ವಾಣಿಜ್ಯ ಕೃಷಿ ವಹಿವಾಟು ರಶೀದಿ (GST ತೆರಿಗೆ ಬಿಲ್ ಅಲ್ಲ)',
    downloadPdfBtn: 'PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
    downloadingPdf: 'PDF ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    explainInvoiceAiBtn: 'AI ಮೂಲಕ ಬಿಲ್ ವಿವರಿಸಿ',
    explainingAi: 'AI ವಿವರಿಸುತ್ತಿದೆ...',
    updatePaymentBtn: 'ಪಾವತಿ ಸ್ಥಿತಿ ನವೀಕರಿಸಿ',
    savePaymentBtn: 'ಪಾವತಿ ಉಳಿಸಿ',
    paymentRefPlaceholder: 'ಉದಾ: UPI / ಬ್ಯಾಂಕ್ UTR ಸಂಖ್ಯೆ',
    txHistoryTitle: 'ವಹಿವಾಟು ಇತಿಹಾಸ',
    txHistorySubtitle: 'ನಿಮ್ಮ ಎಲ್ಲಾ ಬೆಳೆ ಮಾರಾಟಗಳು, ಪಾವತಿ ಸ್ಥಿತಿ ಮತ್ತು ಬಿಲ್‌ಗಳನ್ನು ಒಂದೇ ಕಡೆ ನೋಡಿ.',
    allStatuses: 'ಎಲ್ಲಾ',
    filterByStatus: 'ವಹಿವಾಟು ಸ್ಥಿತಿ',
    filterByPayment: 'ಪಾವತಿ ಸ್ಥಿತಿ',
    viewInvoiceBtn: 'PDF ಬಿಲ್',
    cancelSaleBtn: 'ಮಾರಾಟ ರದ್ದುಮಾಡಿ',
    reportsTitleFarmer: 'ನನ್ನ ವಹಿವಾಟು ವರದಿಗಳು',
    reportsTitleBuyer: 'ವಹಿವಾಟು ವರದಿ ರಚಿಸಿ',
    reportsSubtitle: 'ದೈನಂದಿನ, ವಾರದ, ತಿಂಗಳ ಅಥವಾ ಆಯ್ದ ದಿನಾಂಕದ PDF ವರದಿಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
    periodLabels: {
      daily: 'ದೈನಂದಿನ',
      weekly: 'ವಾರದ',
      monthly: 'ತಿಂಗಳ',
      custom: 'ದಿನಾಂಕ ಆಯ್ಕೆ',
    },
    startDateLabel: 'ಪ್ರಾರಂಭ ದಿನಾಂಕ',
    endDateLabel: 'ಅಂತ್ಯ ದಿನಾಂಕ',
    generatePdfReportBtn: 'PDF ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
    generatingReport: 'PDF ವರದಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    explainActivityAiBtn: 'AI ಮೂಲಕ ವಹಿವಾಟು ವಿವರಿಸಿ',
    totalTransactionsLabel: 'ಒಟ್ಟು ವಹಿವಾಟುಗಳು',
    totalQuantityTradedLabel: 'ಒಟ್ಟು ಪ್ರಮಾಣ',
    totalTradeValueLabel: 'ಒಟ್ಟು ಮೌಲ್ಯ',
    paidSummaryLabel: 'ಪಾವತಿಯಾಗಿದೆ',
    pendingSummaryLabel: 'ಬಾಕಿ ಇದೆ',
    failedSummaryLabel: 'ವಿಫಲವಾಗಿದೆ',
    cropSummaryHeading: 'ಬೆಳೆವಾರು ಸಾರಾಂಶ',
    buyerSummaryHeading: 'ಖರೀದಿದಾರರ ವಾರು ಸಾರಾಂಶ',
    farmerSummaryHeading: 'ರೈತರ ವಾರು ಸಾರಾಂಶ',
    anomaliesHeading: 'ಪರಿಶೀಲನೆಗಾಗಿ ಗುರುತಿಸಿದ ಅಂಶಗಳು',
    recentReportsHeading: 'ಹಿಂದೆ ರಚಿಸಿದ PDF ವರದಿಗಳು',
    noReportsYet: 'ಇನ್ನೂ ಯಾವುದೇ PDF ವರದಿ ರಚಿಸಿಲ್ಲ.',
    paymentStatusLabels: {
      pending: 'ಬಾಕಿ ಇದೆ',
      paid: 'ಪಾವತಿಯಾಗಿದೆ',
      failed: 'ವಿಫಲವಾಗಿದೆ',
    },
    buyerResponseLabels: {
      submitted: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
      counter_pending: 'ಪ್ರತಿ-ಆಫರ್ ಬಾಕಿ',
      counter_accepted: 'ಪ್ರತಿ-ಆಫರ್ ಒಪ್ಪಲಾಗಿದೆ',
      counter_rejected: 'ಪ್ರತಿ-ಆಫರ್ ತಿರಸ್ಕೃತ',
      revised: 'ಪರಿಷ್ಕೃತ ಆಫರ್',
    },
    counterStatusLabels: {
      draft: 'ಡ್ರಾಫ್ಟ್',
      sent: 'ಕಳುಹಿಸಲಾಗಿದೆ',
      buyer_accepted: 'ಖರೀದಿದಾರರು ಒಪ್ಪಿದರು',
      buyer_rejected: 'ಖರೀದಿದಾರರು ತಿರಸ್ಕರಿಸಿದರು',
      buyer_countered: 'ಪರಿಷ್ಕೃತ ದರ ಬಂದಿದೆ',
      expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
      cancelled: 'ರದ್ದಾಗಿದೆ',
    },
  },
  'hi-IN': {
    navCompareOffers: 'ऑफर तुलना',
    navNegotiatorAi: 'Negotiator AI',
    navMyInvoices: 'मेरे बिल',
    navTransactionHistory: 'लेन-देन इतिहास',
    navMyReports: 'मेरी रिपोर्ट',
    buyerTabSubmittedOffers: 'भेजे गए ऑफर',
    buyerTabNegotiations: 'बातचीत के जवाब',
    buyerTabInvoices: 'मेरे बिल',
    buyerTabTransactions: 'लेन-देन इतिहास',
    buyerTabReports: 'रिपोर्ट बनाएं',
    additionalChargesOptionalLabel: 'अतिरिक्त शुल्क ₹ (वैकल्पिक)',
    validUntilOptionalLabel: 'ऑफर वैधता तिथि (वैकल्पिक)',
    notSpecified: 'बताया नहीं गया',
    compareTitle: 'खरीदार ऑफर की तुलना',
    compareSubtitle: 'कीमत, मात्रा और पिकअप शर्तों के आधार पर सभी ऑफर की साफ तुलना देखें।',
    selectListingLabel: 'फसल चुनें',
    preferenceLabel: 'आपकी प्राथमिकता',
    preferences: {
      balanced: 'संतुलित (सबसे अच्छा मेल)',
      highest_payout: 'सबसे ज़्यादा पैसा',
      farm_pickup: 'खेत से पिकअप',
      full_quantity: 'पूरी फसल की खरीद',
    },
    highestPriceHighlight: 'सबसे ऊंचा दाम',
    bestMatchHighlight: 'आपकी पसंद के अनुसार सर्वोत्तम',
    differencesHeading: 'मुख्य अंतर',
    importantConditionsHeading: 'ज़रूरी शर्तें',
    totalOfferedLabel: 'कुल ऑफर राशि',
    additionalChargesLabel: 'अतिरिक्त शुल्क',
    netPayableLabel: 'कुल देय राशि',
    validityLabel: 'वैधता',
    responseStatusLabel: 'खरीदार स्थिति',
    coverageLabel: 'मात्रा हिस्सा',
    openNegotiatorBtn: 'Negotiator AI से मोल-भाव करें',
    noComparableListings: 'तुलना के लिए सक्रिय ऑफर वाली कोई फसल अभी नहीं है।',
    marketReferenceLabel: 'CSV बाज़ार संदर्भ मूल्य',
    negotiatorTitle: 'CropConnect Negotiator AI',
    negotiatorSubtitle: 'बाज़ार दर और ऑफर समझें, और अपनी मंज़ूरी से बेहतर काउंटर-ऑफर भेजें।',
    analyzeOffersBtn: 'ऑफर का विश्लेषण करें',
    analyzingNegotiation: 'Negotiator AI विश्लेषण कर रहा है...',
    negotiatorSafetyNotice: 'AI केवल सलाह देता है। आपकी स्पष्ट मंज़ूरी के बिना कोई ऑफर स्वीकार या भेजा नहीं जाएगा।',
    marketComparisonHeading: 'बाज़ार दर से तुलना',
    suggestedCounterHeading: 'सुझाया गया काउंटर-ऑफर दाम',
    rationaleHeading: 'यह दाम क्यों सही है',
    tipsHeading: 'बातचीत के सुझाव',
    composeCounterTitle: 'काउंटर-ऑफर संपादित करें और भेजें',
    selectBuyerOfferLabel: 'किस खरीदार को भेजना है',
    proposedPriceLabel: 'आपका काउंटर-ऑफर दाम (₹ / क्विंटल)',
    proposedQtyLabel: 'मात्रा (किलो)',
    messageToBuyerLabel: 'खरीदार के लिए संदेश',
    saveDraftBtn: 'ड्राफ्ट सहेजें',
    updateDraftBtn: 'ड्राफ्ट अपडेट करें',
    reviewAndSendBtn: 'समीक्षा करें और भेजें',
    confirmSendTitle: 'काउंटर-ऑफर भेजने की पुष्टि करें',
    confirmSendWarning: 'आपकी मंज़ूरी के बाद यह काउंटर-ऑफर खरीदार को भेजा जाएगा।',
    confirmSendYes: 'हां, काउंटर-ऑफर भेजें',
    cancelCounterBtn: 'रद्द करें',
    negotiationHistoryTitle: 'बातचीत का इतिहास',
    noNegotiationsYet: 'अभी तक कोई काउंटर-ऑफर नहीं भेजा गया है।',
    buyerNegotiationsTitle: 'किसानों के काउंटर-ऑफर',
    buyerNegotiationsSubtitle: 'किसानों से मिले काउंटर-ऑफर देखें — स्वीकार करें, नया दाम भेजें या अस्वीकार करें।',
    acceptCounterBtn: 'स्वीकार करें और सौदा पक्का करें',
    reviseOfferBtn: 'संशोधित दाम भेजें',
    declineCounterBtn: 'अस्वीकार करें',
    revisedPriceLabel: 'आपका नया दाम (₹ / क्विंटल)',
    revisedQtyLabel: 'मात्रा (किलो)',
    buyerNoteLabel: 'किसान के लिए संदेश (वैकल्पिक)',
    sendRevisedBtn: 'नया ऑफर भेजें',
    farmerProposedLabel: 'किसान का प्रस्तावित दाम',
    yourOriginalLabel: 'आपका पुराना दाम',
    invoicesTitle: 'CropConnect Smart Invoice',
    invoicesSubtitle: 'पक्के सौदों के स्वचालित PDF बिल देखें और डाउनलोड करें।',
    noInvoicesYet: 'अभी कोई बिल नहीं बना है। सौदा पक्का होते ही बिल अपने आप बन जाएगा।',
    invoiceNumberLabel: 'बिल संख्या',
    transactionIdLabel: 'लेन-देन ID',
    subtotalLabel: 'उप-योग',
    finalPayableLabel: 'अंतिम देय राशि',
    paymentStatusLabel: 'भुगतान स्थिति',
    paymentRefLabel: 'भुगतान संदर्भ संख्या',
    nonGstNotice: 'वाणिज्यिक कृषि व्यापार रसीद (GST कर बिल नहीं)',
    downloadPdfBtn: 'PDF डाउनलोड करें',
    downloadingPdf: 'PDF तैयार हो रहा है...',
    explainInvoiceAiBtn: 'AI से बिल समझें',
    explainingAi: 'AI समझा रहा है...',
    updatePaymentBtn: 'भुगतान स्थिति बदलें',
    savePaymentBtn: 'भुगतान सहेजें',
    paymentRefPlaceholder: 'जैसे: UPI / बैंक UTR नंबर',
    txHistoryTitle: 'लेन-देन इतिहास',
    txHistorySubtitle: 'अपनी सभी फसल बिक्री, भुगतान स्थिति और PDF बिल एक जगह देखें।',
    allStatuses: 'सभी',
    filterByStatus: 'लेन-देन स्थिति',
    filterByPayment: 'भुगतान स्थिति',
    viewInvoiceBtn: 'PDF बिल',
    cancelSaleBtn: 'सौदा रद्द करें',
    reportsTitleFarmer: 'मेरी लेन-देन रिपोर्ट',
    reportsTitleBuyer: 'लेन-देन रिपोर्ट बनाएं',
    reportsSubtitle: 'दैनिक, साप्ताहिक, मासिक या कस्टम तारीख की PDF रिपोर्ट डाउनलोड करें।',
    periodLabels: {
      daily: 'दैनिक',
      weekly: 'साप्ताहिक',
      monthly: 'मासिक',
      custom: 'कस्टम तारीख',
    },
    startDateLabel: 'शुरू तारीख',
    endDateLabel: 'अंतिम तारीख',
    generatePdfReportBtn: 'PDF रिपोर्ट डाउनलोड करें',
    generatingReport: 'PDF रिपोर्ट बन रही है...',
    explainActivityAiBtn: 'AI से सारांश समझें',
    totalTransactionsLabel: 'कुल लेन-देन',
    totalQuantityTradedLabel: 'कुल मात्रा',
    totalTradeValueLabel: 'कुल व्यापार मूल्य',
    paidSummaryLabel: 'भुगतान पूर्ण',
    pendingSummaryLabel: 'बाकी',
    failedSummaryLabel: 'विफल',
    cropSummaryHeading: 'फसल-वार सारांश',
    buyerSummaryHeading: 'खरीदार-वार सारांश',
    farmerSummaryHeading: 'किसान-वार सारांश',
    anomaliesHeading: 'समीक्षा के लिए महत्वपूर्ण संकेत',
    recentReportsHeading: 'पिछली बनाई गई PDF रिपोर्ट',
    noReportsYet: 'अभी तक कोई PDF रिपोर्ट नहीं बनाई गई है।',
    paymentStatusLabels: {
      pending: 'बाकी',
      paid: 'भुगतान पूर्ण',
      failed: 'विफल',
    },
    buyerResponseLabels: {
      submitted: 'भेजा गया',
      counter_pending: 'काउंटर-ऑफर लंबित',
      counter_accepted: 'काउंटर-ऑफर स्वीकृत',
      counter_rejected: 'काउंटर-ऑफर अस्वीकृत',
      revised: 'संशोधित ऑफर',
    },
    counterStatusLabels: {
      draft: 'ड्राफ्ट',
      sent: 'भेजा गया',
      buyer_accepted: 'खरीदार ने स्वीकार किया',
      buyer_rejected: 'खरीदार ने अस्वीकार किया',
      buyer_countered: 'संशोधित ऑफर आया',
      expired: 'अवधि समाप्त',
      cancelled: 'रद्द',
    },
  },
  'en-IN': {
    navCompareOffers: 'Compare Buyer Offers',
    navNegotiatorAi: 'Negotiator AI',
    navMyInvoices: 'My Invoices',
    navTransactionHistory: 'Transaction History',
    navMyReports: 'My Reports',
    buyerTabSubmittedOffers: 'Submitted Offers',
    buyerTabNegotiations: 'Negotiation Responses',
    buyerTabInvoices: 'My Invoices',
    buyerTabTransactions: 'Transaction History',
    buyerTabReports: 'Generate Reports',
    additionalChargesOptionalLabel: 'Additional Charges ₹ (optional)',
    validUntilOptionalLabel: 'Offer Valid Until (optional)',
    notSpecified: 'Not specified',
    compareTitle: 'Compare Buyer Offers',
    compareSubtitle: 'Review competing bids side-by-side by price, quantity coverage, delivery terms, and preferences.',
    selectListingLabel: 'Select Crop Listing',
    preferenceLabel: 'Your Priority',
    preferences: {
      balanced: 'Balanced Match',
      highest_payout: 'Highest Payout',
      farm_pickup: 'Farm Pickup Preferred',
      full_quantity: 'Full Quantity Match',
    },
    highestPriceHighlight: 'Highest Offered Price',
    bestMatchHighlight: 'Best Matching Offer',
    differencesHeading: 'Key Differences Between Offers',
    importantConditionsHeading: 'Important Conditions',
    totalOfferedLabel: 'Total Offered Amount',
    additionalChargesLabel: 'Additional Charges',
    netPayableLabel: 'Net Stated Amount',
    validityLabel: 'Offer Validity',
    responseStatusLabel: 'Buyer Response',
    coverageLabel: 'Quantity Coverage',
    openNegotiatorBtn: 'Negotiate with AI',
    noComparableListings: 'You have no open crop listings with buyer offers to compare yet.',
    marketReferenceLabel: 'CSV Market Reference',
    negotiatorTitle: 'CropConnect Negotiator AI',
    negotiatorSubtitle: 'Analyze competing buyer offers with verified CSV market context and send farmer-approved counteroffers.',
    analyzeOffersBtn: 'Analyze Offers with AI',
    analyzingNegotiation: 'CropConnect Negotiator AI is analyzing...',
    negotiatorSafetyNotice: 'AI only advises. No offer is ever accepted or counteroffer sent without your explicit approval.',
    marketComparisonHeading: 'Market Reference Comparison',
    suggestedCounterHeading: 'Suggested Counteroffer Price',
    rationaleHeading: 'Why This Counteroffer Makes Sense',
    tipsHeading: 'Negotiation Tips',
    composeCounterTitle: 'Review, Edit & Send Counteroffer',
    selectBuyerOfferLabel: 'Target Buyer Offer',
    proposedPriceLabel: 'Your Counteroffer Price (₹ / quintal)',
    proposedQtyLabel: 'Quantity (kg)',
    messageToBuyerLabel: 'Message to Buyer',
    saveDraftBtn: 'Save Draft',
    updateDraftBtn: 'Update Draft',
    reviewAndSendBtn: 'Approve & Send Counteroffer',
    confirmSendTitle: 'Confirm Sending Counteroffer',
    confirmSendWarning: 'Once you approve, this counteroffer will be sent to the buyer for their response.',
    confirmSendYes: 'Yes, Send Counteroffer',
    cancelCounterBtn: 'Cancel',
    negotiationHistoryTitle: 'Negotiation History',
    noNegotiationsYet: 'No counteroffers drafted or sent yet.',
    buyerNegotiationsTitle: 'Negotiation Responses',
    buyerNegotiationsSubtitle: 'Review farmer counteroffers — accept to finalize the deal, send a revised offer, or decline.',
    acceptCounterBtn: 'Accept Counteroffer & Finalize Deal',
    reviseOfferBtn: 'Send Revised Offer',
    declineCounterBtn: 'Decline',
    revisedPriceLabel: 'Revised Price (₹ / quintal)',
    revisedQtyLabel: 'Quantity (kg)',
    buyerNoteLabel: 'Note to Farmer (optional)',
    sendRevisedBtn: 'Submit Revised Offer',
    farmerProposedLabel: 'Farmer Counteroffer',
    yourOriginalLabel: 'Your Original Offer',
    invoicesTitle: 'CropConnect Smart Invoice',
    invoicesSubtitle: 'Automatically generated PDF trade invoices for every finalized transaction.',
    noInvoicesYet: 'No invoices generated yet. Finalize a buyer offer to automatically generate your Smart Invoice.',
    invoiceNumberLabel: 'Invoice Number',
    transactionIdLabel: 'Transaction ID',
    subtotalLabel: 'Subtotal',
    finalPayableLabel: 'Final Payable Amount',
    paymentStatusLabel: 'Payment Status',
    paymentRefLabel: 'Payment Reference',
    nonGstNotice: 'Commercial agricultural trade receipt (not a GST tax invoice)',
    downloadPdfBtn: 'Download PDF',
    downloadingPdf: 'Preparing PDF...',
    explainInvoiceAiBtn: 'Explain Invoice with AI',
    explainingAi: 'Generating explanation...',
    updatePaymentBtn: 'Update Payment Status',
    savePaymentBtn: 'Save Payment Status',
    paymentRefPlaceholder: 'e.g. UPI / Bank UTR reference',
    txHistoryTitle: 'Transaction History',
    txHistorySubtitle: 'Track confirmed, completed, and cancelled trades alongside payment statuses and invoices.',
    allStatuses: 'All',
    filterByStatus: 'Trade Status',
    filterByPayment: 'Payment Status',
    viewInvoiceBtn: 'Download Invoice PDF',
    cancelSaleBtn: 'Cancel Sale',
    reportsTitleFarmer: 'My Reports',
    reportsTitleBuyer: 'Generate Reports',
    reportsSubtitle: 'Generate verified Daily, Weekly, Monthly, or Custom Date Range PDF transaction reports.',
    periodLabels: {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      custom: 'Custom Range',
    },
    startDateLabel: 'Start Date',
    endDateLabel: 'End Date',
    generatePdfReportBtn: 'Download PDF Report',
    generatingReport: 'Generating PDF Report...',
    explainActivityAiBtn: 'AI Explain My Activity',
    totalTransactionsLabel: 'Total Transactions',
    totalQuantityTradedLabel: 'Total Quantity Traded',
    totalTradeValueLabel: 'Total Trade Value',
    paidSummaryLabel: 'Paid',
    pendingSummaryLabel: 'Pending',
    failedSummaryLabel: 'Failed',
    cropSummaryHeading: 'Crop-Wise Summary',
    buyerSummaryHeading: 'Buyer-Wise Summary',
    farmerSummaryHeading: 'Farmer-Wise Summary',
    anomaliesHeading: 'Flagged for Human Review',
    recentReportsHeading: 'Previously Generated PDF Reports',
    noReportsYet: 'No PDF reports generated yet.',
    paymentStatusLabels: {
      pending: 'Pending',
      paid: 'Paid',
      failed: 'Failed',
    },
    buyerResponseLabels: {
      submitted: 'Submitted',
      counter_pending: 'Counteroffer Pending',
      counter_accepted: 'Counteroffer Accepted',
      counter_rejected: 'Counteroffer Declined',
      revised: 'Revised Offer',
    },
    counterStatusLabels: {
      draft: 'Draft',
      sent: 'Sent to Buyer',
      buyer_accepted: 'Accepted by Buyer',
      buyer_rejected: 'Declined by Buyer',
      buyer_countered: 'Buyer Sent Revised Offer',
      expired: 'Expired',
      cancelled: 'Cancelled',
    },
  },
};
