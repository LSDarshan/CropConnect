import type {
  AgriMartOrderStatus,
  AgriMartPaymentMethod,
  AgriMartPaymentStatus,
  AgriMartRewardEntryType,
  LanguageCode,
} from '../../shared/types';

export interface AgriMartTranslations {
  navAgriMart: string;
  brandTitle: string;
  tagline: string;
  demoCatalogNotice: string;
  tabShop: string;
  tabWallet: string;
  tabOrders: string;
  tabCart: string;
  tabAdmin: string;
  searchPlaceholder: string;
  allCategories: string;
  categoriesHeading: string;
  productsHeading: string;
  inStockLabel: string;
  outOfStockLabel: string;
  onlyLeftLabel: string;
  demoItemLabel: string;
  mrpLabel: string;
  saveUpToPoints: string;
  viewDetailsBtn: string;
  addToCartBtn: string;
  addedToCartFeedback: string;
  signInFarmerForMart: string;
  buyerNoticeForMart: string;
  // Product Detail
  backToShop: string;
  quantityLabel: string;
  pointsPreviewTitle: string;
  maxRedeemForItem: string;
  ratingLabel: string;
  // Wallet
  walletTitle: string;
  availablePointsLabel: string;
  equivalentValueLabel: string;
  earnedPointsLabel: string;
  redeemedPointsLabel: string;
  refundedPointsLabel: string;
  conversionRuleLabel: string;
  redemptionLimitsLabel: string;
  recentWalletLedgerTitle: string;
  noWalletTransactions: string;
  entryTypes: Record<AgriMartRewardEntryType, string>;
  // Cart & Checkout
  cartTitle: string;
  emptyCartTitle: string;
  emptyCartDesc: string;
  browseProductsBtn: string;
  subtotalLabel: string;
  deliveryChargesLabel: string;
  freeDeliveryLabel: string;
  freeDeliveryThresholdNote: string;
  redeemPointsLabel: string;
  applyMaxPointsBtn: string;
  clearPointsBtn: string;
  rewardDiscountLabel: string;
  finalPayableLabel: string;
  deliveryDetailsTitle: string;
  recipientNameLabel: string;
  recipientPhoneLabel: string;
  deliveryAddressLabel: string;
  villageOrCityLabel: string;
  districtLabel: string;
  pincodeLabel: string;
  orderNotesLabel: string;
  paymentMethodLabel: string;
  paymentMethods: Record<AgriMartPaymentMethod, string>;
  paymentGatewayNotice: string;
  confirmOrderBtn: string;
  placingOrderBtn: string;
  orderSuccessBanner: string;
  // Orders
  ordersTitle: string;
  noOrdersYet: string;
  orderNumberLabel: string;
  orderDateLabel: string;
  pointsUsedLabel: string;
  discountGivenLabel: string;
  totalPaidPayableLabel: string;
  paymentStatusLabel: string;
  orderStatusLabel: string;
  deliveryToLabel: string;
  cancelOrderBtn: string;
  confirmCancelPrompt: string;
  orderCancelledSuccess: string;
  orderStatuses: Record<AgriMartOrderStatus, string>;
  paymentStatuses: Record<AgriMartPaymentStatus, string>;
  // Rewards View CTA
  shopWithRewardsCta: string;
  // Voice assistant quick sample
  voiceAgriMartSample: string;
  openAgriMartAction: string;
  // Admin
  adminTitle: string;
  adminAccessRequiredTitle: string;
  adminFirstClaimDesc: string;
  adminVerifyDesc: string;
  adminPasscodeLabel: string;
  adminClaimBtn: string;
  adminProductsTab: string;
  adminOrdersTab: string;
  adminSettingsTab: string;
  adminLedgerTab: string;
  addProductBtn: string;
  editProductBtn: string;
  deactivateProductBtn: string;
  reactivateProductBtn: string;
  uploadImageBtn: string;
  saveProductBtn: string;
  saveSettingsBtn: string;
  settingsSavedMsg: string;
}

export const AGRIMART_TRANSLATIONS: Record<LanguageCode, AgriMartTranslations> = {
  'en-IN': {
    navAgriMart: 'AgriMart – Shop with Rewards',
    brandTitle: 'CropConnect AgriMart',
    tagline: 'Earn through farming. Save on farming.',
    demoCatalogNotice:
      'Starter Demo Catalog — Products shown below are demo agricultural items until store inventory is updated by an administrator.',
    tabShop: 'Shop',
    tabWallet: 'Rewards Wallet',
    tabOrders: 'My Orders',
    tabCart: 'Cart',
    tabAdmin: 'Admin',
    searchPlaceholder: 'Search tools, fertilizers, seeds, sprayers...',
    allCategories: 'All Categories',
    categoriesHeading: 'Categories',
    productsHeading: 'Agricultural Essentials',
    inStockLabel: 'In Stock',
    outOfStockLabel: 'Out of Stock',
    onlyLeftLabel: 'left',
    demoItemLabel: 'Demo Catalog',
    mrpLabel: 'MRP',
    saveUpToPoints: 'Redeem up to',
    viewDetailsBtn: 'View Details',
    addToCartBtn: 'Add to Cart',
    addedToCartFeedback: 'Added to Cart',
    signInFarmerForMart: 'Sign in with your Farmer account to redeem reward points and place orders.',
    buyerNoticeForMart: 'AgriMart rewards redemption is available for Farmer accounts.',
    backToShop: 'Back to AgriMart',
    quantityLabel: 'Quantity',
    pointsPreviewTitle: 'Reward Discount Preview',
    maxRedeemForItem: 'Up to',
    ratingLabel: 'Rating',
    walletTitle: 'My AgriMart Rewards Wallet',
    availablePointsLabel: 'Available Points',
    equivalentValueLabel: 'Equivalent Discount Value',
    earnedPointsLabel: 'Total Earned',
    redeemedPointsLabel: 'Points Redeemed',
    refundedPointsLabel: 'Points Refunded',
    conversionRuleLabel: 'Conversion Rule',
    redemptionLimitsLabel: 'Order Limits',
    recentWalletLedgerTitle: 'Reward Transactions Ledger',
    noWalletTransactions: 'No reward transactions recorded yet.',
    entryTypes: {
      earned: 'Earned',
      redeemed: 'Redeemed',
      refunded: 'Refunded',
    },
    cartTitle: 'Shopping Cart & Checkout',
    emptyCartTitle: 'Your AgriMart cart is empty',
    emptyCartDesc: 'Browse tools, fertilizers, seeds, and irrigation gear to save with your points.',
    browseProductsBtn: 'Browse Products',
    subtotalLabel: 'Product Subtotal',
    deliveryChargesLabel: 'Delivery Charges',
    freeDeliveryLabel: 'Free',
    freeDeliveryThresholdNote: 'Free delivery on orders of',
    redeemPointsLabel: 'Reward Points to Redeem',
    applyMaxPointsBtn: 'Use Max Eligible',
    clearPointsBtn: 'Clear',
    rewardDiscountLabel: 'Reward Discount',
    finalPayableLabel: 'Final Payable Amount',
    deliveryDetailsTitle: 'Delivery Address',
    recipientNameLabel: 'Farmer / Recipient Name',
    recipientPhoneLabel: 'Mobile Number',
    deliveryAddressLabel: 'House / Farm / Landmark Address',
    villageOrCityLabel: 'Village / Town',
    districtLabel: 'District',
    pincodeLabel: 'PIN Code',
    orderNotesLabel: 'Delivery Instructions (Optional)',
    paymentMethodLabel: 'Payment Method',
    paymentMethods: {
      cod: 'Cash on Delivery (COD) + Points',
      points_only: 'Fully Covered by Reward Points',
    },
    paymentGatewayNotice:
      'Orders with remaining cash payable use Cash on Delivery and stay Pending payment until delivery.',
    confirmOrderBtn: 'Confirm Order',
    placingOrderBtn: 'Confirming Order...',
    orderSuccessBanner: 'Order confirmed! Track your order below.',
    ordersTitle: 'My AgriMart Orders',
    noOrdersYet: 'You have not placed any AgriMart orders yet.',
    orderNumberLabel: 'Order ID',
    orderDateLabel: 'Order Date',
    pointsUsedLabel: 'Points Redeemed',
    discountGivenLabel: 'Discount Received',
    totalPaidPayableLabel: 'Final Amount',
    paymentStatusLabel: 'Payment Status',
    orderStatusLabel: 'Order Status',
    deliveryToLabel: 'Deliver To',
    cancelOrderBtn: 'Cancel Order',
    confirmCancelPrompt: 'Cancel this order and restore any redeemed reward points?',
    orderCancelledSuccess: 'Order cancelled and eligible reward points restored.',
    orderStatuses: {
      pending: 'Pending',
      confirmed: 'Confirmed',
      processing: 'Processing',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      refunded: 'Refunded',
    },
    paymentStatuses: {
      pending: 'Pending',
      paid: 'Paid',
      refunded: 'Refunded',
    },
    shopWithRewardsCta: 'Shop in AgriMart with Rewards',
    voiceAgriMartSample: 'Show me fertilizers I can buy with my points.',
    openAgriMartAction: 'Open AgriMart Store',
    adminTitle: 'AgriMart Admin Management',
    adminAccessRequiredTitle: 'Administrator Verification Required',
    adminFirstClaimDesc:
      'No administrator passcode has been set yet. Create a secure admin passcode (minimum 6 characters) to manage AgriMart inventory, settings, and orders.',
    adminVerifyDesc: 'Enter your administrator passcode to unlock AgriMart management controls.',
    adminPasscodeLabel: 'Administrator Passcode',
    adminClaimBtn: 'Unlock Admin Access',
    adminProductsTab: 'Products',
    adminOrdersTab: 'Orders',
    adminSettingsTab: 'Reward Settings',
    adminLedgerTab: 'Reward Ledger',
    addProductBtn: 'Add Product',
    editProductBtn: 'Edit',
    deactivateProductBtn: 'Deactivate',
    reactivateProductBtn: 'Activate',
    uploadImageBtn: 'Upload Image',
    saveProductBtn: 'Save Product',
    saveSettingsBtn: 'Save Settings',
    settingsSavedMsg: 'Marketplace settings updated.',
  },
  'kn-IN': {
    navAgriMart: 'ಅಗ್ರಿಮಾರ್ಟ್ – ಬಹುಮಾನ ಅಂಕಗಳೊಂದಿಗೆ ಖರೀದಿಸಿ',
    brandTitle: 'CropConnect ಅಗ್ರಿಮಾರ್ಟ್',
    tagline: 'ಕೃಷಿಯಿಂದ ಗಳಿಸಿ. ಕೃಷಿಯಲ್ಲಿ ಉಳಿಸಿ.',
    demoCatalogNotice:
      'ಪ್ರಾರಂಭಿಕ ಡೆಮೊ ಪಟ್ಟಿ — ನಿರ್ವಾಹಕರು ನಿಜವಾದ ಉತ್ಪನ್ನಗಳನ್ನು ಸೇರಿಸುವವರೆಗೆ ಕೆಳಗಿನ ಉತ್ಪನ್ನಗಳನ್ನು ಡೆಮೊ ಕೃಷಿ ವಸ್ತುಗಳಾಗಿ ತೋರಿಸಲಾಗಿದೆ.',
    tabShop: 'ಖರೀದಿಸಿ',
    tabWallet: 'ಬಹುಮಾನ ವಾಲೆಟ್',
    tabOrders: 'ನನ್ನ ಆರ್ಡರ್‌ಗಳು',
    tabCart: 'ಕಾರ್ಟ್',
    tabAdmin: 'ನಿರ್ವಾಹಕರು',
    searchPlaceholder: 'ಉಪಕರಣಗಳು, ಗೊಬ್ಬರ, ಬೀಜಗಳು, ಸಿಂಪಡಣೆ ಹುಡುಕಿ...',
    allCategories: 'ಎಲ್ಲಾ ವರ್ಗಗಳು',
    categoriesHeading: 'ಉತ್ಪನ್ನ ವರ್ಗಗಳು',
    productsHeading: 'ಕೃಷಿ ಅಗತ್ಯ ವಸ್ತುಗಳು',
    inStockLabel: 'ಲಭ್ಯವಿದೆ',
    outOfStockLabel: 'ಸ್ಟಾಕ್ ಇಲ್ಲ',
    onlyLeftLabel: 'ಬಾಕಿ ಇದೆ',
    demoItemLabel: 'ಡೆಮೊ ಪಟ್ಟಿ',
    mrpLabel: 'ಮೂಲ ಬೆಲೆ',
    saveUpToPoints: 'ಬಳಸಬಹುದಾದ ಅಂಕಗಳು:',
    viewDetailsBtn: 'ವಿವರ ನೋಡಿ',
    addToCartBtn: 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ',
    addedToCartFeedback: 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ',
    signInFarmerForMart: 'ಬಹುಮಾನ ಅಂಕಗಳನ್ನು ಬಳಸಲು ಮತ್ತು ಆರ್ಡರ್ ಮಾಡಲು ನಿಮ್ಮ ರೈತ ಖಾತೆಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    buyerNoticeForMart: 'ಅಗ್ರಿಮಾರ್ಟ್ ಬಹುಮಾನ ಅಂಕಗಳ ಬಳಕೆ ರೈತ ಖಾತೆಗಳಿಗೆ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
    backToShop: 'ಅಗ್ರಿಮಾರ್ಟ್‌ಗೆ ಹಿಂತಿರುಗಿ',
    quantityLabel: 'ಪ್ರಮಾಣ',
    pointsPreviewTitle: 'ಬಹುಮಾನ ರಿಯಾಯಿತಿ ಅಂದಾಜು',
    maxRedeemForItem: 'ಗರಿಷ್ಠ',
    ratingLabel: 'ರೇಟಿಂಗ್',
    walletTitle: 'ನನ್ನ ಅಗ್ರಿಮಾರ್ಟ್ ಬಹುಮಾನ ವಾಲೆಟ್',
    availablePointsLabel: 'ಲಭ್ಯವಿರುವ ಅಂಕಗಳು',
    equivalentValueLabel: 'ಸಮಾನ ರಿಯಾಯಿತಿ ಮೌಲ್ಯ',
    earnedPointsLabel: 'ಒಟ್ಟು ಗಳಿಸಿದ ಅಂಕಗಳು',
    redeemedPointsLabel: 'ಬಳಸಿದ ಅಂಕಗಳು',
    refundedPointsLabel: 'ಮರುಪಾವತಿಸಿದ ಅಂಕಗಳು',
    conversionRuleLabel: 'ಪರಿವರ್ತನೆ ನಿಯಮ',
    redemptionLimitsLabel: 'ಆರ್ಡರ್ ಮಿತಿಗಳು',
    recentWalletLedgerTitle: 'ಬಹುಮಾನ ವಹಿವಾಟು ದಾಖಲೆ',
    noWalletTransactions: 'ಇನ್ನೂ ಯಾವುದೇ ಬಹುಮಾನ ವಹಿವಾಟುಗಳು ದಾಖಲಾಗಿಲ್ಲ.',
    entryTypes: {
      earned: 'ಗಳಿಸಿದ',
      redeemed: 'ಬಳಸಿದ',
      refunded: 'ಮರುಪಾವತಿ',
    },
    cartTitle: 'ಶಾಪಿಂಗ್ ಕಾರ್ಟ್ ಮತ್ತು ಚೆಕ್‌ಔಟ್',
    emptyCartTitle: 'ನಿಮ್ಮ ಅಗ್ರಿಮಾರ್ಟ್ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ',
    emptyCartDesc: 'ನಿಮ್ಮ ಅಂಕಗಳೊಂದಿಗೆ ಉಳಿಸಲು ಉಪಕರಣಗಳು, ಗೊಬ್ಬರ, ಬೀಜಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.',
    browseProductsBtn: 'ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ',
    subtotalLabel: 'ಉತ್ಪನ್ನಗಳ ಒಟ್ಟು ಬೆಲೆ',
    deliveryChargesLabel: 'ಡೆಲಿವರಿ ಶುಲ್ಕ',
    freeDeliveryLabel: 'ಉಚಿತ',
    freeDeliveryThresholdNote: 'ಉಚಿತ ಡೆಲಿವರಿಗೆ ಕನಿಷ್ಠ ಆರ್ಡರ್:',
    redeemPointsLabel: 'ಬಳಸಬೇಕಾದ ಬಹುಮಾನ ಅಂಕಗಳು',
    applyMaxPointsBtn: 'ಗರಿಷ್ಠ ಅಂಕ ಬಳಸಿ',
    clearPointsBtn: 'ತೆರವುಗೊಳಿಸಿ',
    rewardDiscountLabel: 'ಬಹುಮಾನ ರಿಯಾಯಿತಿ',
    finalPayableLabel: 'ಪಾವತಿಸಬೇಕಾದ ಅಂತಿಮ ಮೊತ್ತ',
    deliveryDetailsTitle: 'ಡೆಲಿವರಿ ವಿಳಾಸ',
    recipientNameLabel: 'ರೈತರು / ಸ್ವೀಕರಿಸುವವರ ಹೆಸರು',
    recipientPhoneLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    deliveryAddressLabel: 'ಮನೆ / ತೋಟ / ವಿಳಾಸ',
    villageOrCityLabel: 'ಗ್ರಾಮ / ಪಟ್ಟಣ',
    districtLabel: 'ಜಿಲ್ಲೆ',
    pincodeLabel: 'ಪಿನ್ ಕೋಡ್',
    orderNotesLabel: 'ಡೆಲಿವರಿ ಸೂಚನೆಗಳು (ಐಚ್ಛಿಕ)',
    paymentMethodLabel: 'ಪಾವತಿ ವಿಧಾನ',
    paymentMethods: {
      cod: 'ಡೆಲಿವರಿ ಸಮಯದಲ್ಲಿ ನಗದು (COD) + ಅಂಕಗಳು',
      points_only: 'ಸಂಪೂರ್ಣವಾಗಿ ಬಹುಮಾನ ಅಂಕಗಳಿಂದ',
    },
    paymentGatewayNotice:
      'ನಗದು ಬಾಕಿ ಇರುವ ಆರ್ಡರ್‌ಗಳು ಡೆಲಿವರಿ ಸಮಯದಲ್ಲಿ ನಗದು (COD) ಆಗಿರುತ್ತವೆ ಮತ್ತು ಡೆಲಿವರಿ ವರೆಗೆ ಬಾಕಿ ಎಂದು ತೋರಿಸುತ್ತವೆ.',
    confirmOrderBtn: 'ಆರ್ಡರ್ ದೃಢೀಕರಿಸಿ',
    placingOrderBtn: 'ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗುತ್ತಿದೆ...',
    orderSuccessBanner: 'ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ! ಕೆಳಗೆ ನಿಮ್ಮ ಆರ್ಡರ್ ವಿವರ ನೋಡಿ.',
    ordersTitle: 'ನನ್ನ ಅಗ್ರಿಮಾರ್ಟ್ ಆರ್ಡರ್‌ಗಳು',
    noOrdersYet: 'ನೀವು ಇನ್ನೂ ಯಾವುದೇ ಅಗ್ರಿಮಾರ್ಟ್ ಆರ್ಡರ್‌ಗಳನ್ನು ಮಾಡಿಲ್ಲ.',
    orderNumberLabel: 'ಆರ್ಡರ್ ಸಂಖ್ಯೆ',
    orderDateLabel: 'ಆರ್ಡರ್ ದಿನಾಂಕ',
    pointsUsedLabel: 'ಬಳಸಿದ ಅಂಕಗಳು',
    discountGivenLabel: 'ಪಡೆದ ರಿಯಾಯಿತಿ',
    totalPaidPayableLabel: 'ಅಂತಿಮ ಮೊತ್ತ',
    paymentStatusLabel: 'ಪಾವತಿ ಸ್ಥಿತಿ',
    orderStatusLabel: 'ಆರ್ಡರ್ ಸ್ಥಿತಿ',
    deliveryToLabel: 'ಡೆಲಿವರಿ ವಿಳಾಸ',
    cancelOrderBtn: 'ಆರ್ಡರ್ ರದ್ದುಮಾಡಿ',
    confirmCancelPrompt: 'ಈ ಆರ್ಡರ್ ರದ್ದುಮಾಡಿ ಬಳಸಿದ ಬಹುಮಾನ ಅಂಕಗಳನ್ನು ಹಿಂಪಡೆಯಬೇಕೇ?',
    orderCancelledSuccess: 'ಆರ್ಡರ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ ಮತ್ತು ಅರ್ಹ ಅಂಕಗಳನ್ನು ವಾಲೆಟ್‌ಗೆ ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ.',
    orderStatuses: {
      pending: 'ಬಾಕಿ ಇದೆ',
      confirmed: 'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
      processing: 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ',
      shipped: 'ಕಳುಹಿಸಲಾಗಿದೆ',
      delivered: 'ತಲುಪಿಸಲಾಗಿದೆ',
      cancelled: 'ರದ್ದುಗೊಂಡಿದೆ',
      refunded: 'ಮರುಪಾವತಿಸಲಾಗಿದೆ',
    },
    paymentStatuses: {
      pending: 'ಬಾಕಿ ಇದೆ',
      paid: 'ಪಾವತಿಸಲಾಗಿದೆ',
      refunded: 'ಮರುಪಾವತಿಸಲಾಗಿದೆ',
    },
    shopWithRewardsCta: 'ಅಗ್ರಿಮಾರ್ಟ್‌ನಲ್ಲಿ ಅಂಕಗಳಿಂದ ಖರೀದಿಸಿ',
    voiceAgriMartSample: 'ನನ್ನ ಪಾಯಿಂಟ್ಗಳನ್ನು ಬಳಸಿ ಗೊಬ್ಬರ ತೋರಿಸಿ.',
    openAgriMartAction: 'ಅಗ್ರಿಮಾರ್ಟ್ ತೆರೆಯಿರಿ',
    adminTitle: 'ಅಗ್ರಿಮಾರ್ಟ್ ನಿರ್ವಹಣೆ',
    adminAccessRequiredTitle: 'ನಿರ್ವಾಹಕರ ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ',
    adminFirstClaimDesc:
      'ಇನ್ನೂ ನಿರ್ವಾಹಕ ಪಾಸ್‌ಕೋಡ್ ಹೊಂದಿಸಲಾಗಿಲ್ಲ. ಉತ್ಪನ್ನಗಳು, ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಆರ್ಡರ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳ ಪಾಸ್‌ಕೋಡ್ ರಚಿಸಿ.',
    adminVerifyDesc: 'ನಿರ್ವಹಣಾ ನಿಯಂತ್ರಣಗಳನ್ನು ತೆರೆಯಲು ನಿಮ್ಮ ನಿರ್ವಾಹಕ ಪಾಸ್‌ಕೋಡ್ ನಮೂದಿಸಿ.',
    adminPasscodeLabel: 'ನಿರ್ವಾಹಕ ಪಾಸ್‌ಕೋಡ್',
    adminClaimBtn: 'ನಿರ್ವಾಹಕ ಪ್ರವೇಶ ತೆರೆಯಿರಿ',
    adminProductsTab: 'ಉತ್ಪನ್ನಗಳು',
    adminOrdersTab: 'ಆರ್ಡರ್‌ಗಳು',
    adminSettingsTab: 'ರಿಯಾಯಿತಿ ನಿಯಮಗಳು',
    adminLedgerTab: 'ಅಂಕಗಳ ದಾಖಲೆ',
    addProductBtn: 'ಉತ್ಪನ್ನ ಸೇರಿಸಿ',
    editProductBtn: 'ತಿದ್ದುಪಡಿ',
    deactivateProductBtn: 'ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ',
    reactivateProductBtn: 'ಸಕ್ರಿಯಗೊಳಿಸಿ',
    uploadImageBtn: 'ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    saveProductBtn: 'ಉತ್ಪನ್ನ ಉಳಿಸಿ',
    saveSettingsBtn: 'ನಿಯಮಗಳನ್ನು ಉಳಿಸಿ',
    settingsSavedMsg: 'ಮಾರುಕಟ್ಟೆ ನಿಯಮಗಳನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ.',
  },
  'hi-IN': {
    navAgriMart: 'एग्रीमार्ट – रिवॉर्ड पॉइंट्स से खरीदें',
    brandTitle: 'CropConnect एग्रीमार्ट',
    tagline: 'खेती से कमाएं। खेती पर बचाएं।',
    demoCatalogNotice:
      'प्रारंभिक डेमो सूची — जब तक एडमिन वास्तविक उत्पाद नहीं जोड़ता, नीचे दिए गए उत्पाद डेमो कृषि वस्तुओं के रूप में दिखाए गए हैं।',
    tabShop: 'दुकान',
    tabWallet: 'रिवॉर्ड वॉलेट',
    tabOrders: 'मेरे ऑर्डर',
    tabCart: 'कार्ट',
    tabAdmin: 'एडमिन',
    searchPlaceholder: 'औजार, खाद, बीज, स्प्रेयर खोजें...',
    allCategories: 'सभी श्रेणियां',
    categoriesHeading: 'श्रेणियां',
    productsHeading: 'कृषि आवश्यक वस्तुएं',
    inStockLabel: 'उपलब्ध',
    outOfStockLabel: 'स्टॉक समाप्त',
    onlyLeftLabel: 'बचे हैं',
    demoItemLabel: 'डेमो सूची',
    mrpLabel: 'मूल कीमत',
    saveUpToPoints: 'उपयोग सीमा:',
    viewDetailsBtn: 'विवरण देखें',
    addToCartBtn: 'कार्ट में जोड़ें',
    addedToCartFeedback: 'कार्ट में जोड़ा गया',
    signInFarmerForMart: 'रिवॉर्ड पॉइंट्स भुनाने और ऑर्डर करने के लिए अपने किसान खाते से साइन इन करें।',
    buyerNoticeForMart: 'एग्रीमार्ट रिवॉर्ड पॉइंट्स की छूट केवल किसान खातों के लिए उपलब्ध है।',
    backToShop: 'एग्रीमार्ट पर लौटें',
    quantityLabel: 'मात्रा',
    pointsPreviewTitle: 'रिवॉर्ड छूट अनुमान',
    maxRedeemForItem: 'अधिकतम',
    ratingLabel: 'रेटिंग',
    walletTitle: 'मेरा एग्रीमार्ट रिवॉर्ड वॉलेट',
    availablePointsLabel: 'उपलब्ध पॉइंट्स',
    equivalentValueLabel: 'समतुल्य छूट मूल्य',
    earnedPointsLabel: 'कुल अर्जित',
    redeemedPointsLabel: 'उपयोग किए गए',
    refundedPointsLabel: 'वापस किए गए',
    conversionRuleLabel: 'रूपांतरण नियम',
    redemptionLimitsLabel: 'ऑर्डर सीमाएं',
    recentWalletLedgerTitle: 'रिवॉर्ड लेनदेन बही',
    noWalletTransactions: 'अभी तक कोई रिवॉर्ड लेनदेन दर्ज नहीं है।',
    entryTypes: {
      earned: 'अर्जित',
      redeemed: 'उपयोग',
      refunded: 'वापसी',
    },
    cartTitle: 'शॉपिंग कार्ट और चेकआउट',
    emptyCartTitle: 'आपका एग्रीमार्ट कार्ट खाली है',
    emptyCartDesc: 'अपने पॉइंट्स से बचत करने के लिए औजार, खाद, बीज और सिंचाई सामान चुनें।',
    browseProductsBtn: 'उत्पाद देखें',
    subtotalLabel: 'उत्पाद कुल राशि',
    deliveryChargesLabel: 'डिलीवरी शुल्क',
    freeDeliveryLabel: 'मुफ्त',
    freeDeliveryThresholdNote: 'मुफ्त डिलीवरी के लिए न्यूनतम ऑर्डर:',
    redeemPointsLabel: 'रिडीम करने के लिए पॉइंट्स',
    applyMaxPointsBtn: 'अधिकतम लागू करें',
    clearPointsBtn: 'साफ करें',
    rewardDiscountLabel: 'रिवॉर्ड छूट',
    finalPayableLabel: 'अंतिम देय राशि',
    deliveryDetailsTitle: 'डिलीवरी का पता',
    recipientNameLabel: 'किसान / प्राप्तकर्ता का नाम',
    recipientPhoneLabel: 'मोबाइल नंबर',
    deliveryAddressLabel: 'घर / खेत / पता',
    villageOrCityLabel: 'गाँव / शहर',
    districtLabel: 'जिला',
    pincodeLabel: 'पिन कोड',
    orderNotesLabel: 'डिलीवरी निर्देश (वैकल्पिक)',
    paymentMethodLabel: 'भुगतान का तरीका',
    paymentMethods: {
      cod: 'डिलीवरी पर नकद (COD) + पॉइंट्स',
      points_only: 'पूरी तरह रिवॉर्ड पॉइंट्स से भुगतान',
    },
    paymentGatewayNotice:
      'शेष नकद राशि वाले ऑर्डर डिलीवरी पर नकद (COD) होंगे और डिलीवरी तक भुगतान लंबित रहेगा।',
    confirmOrderBtn: 'ऑर्डर पक्का करें',
    placingOrderBtn: 'ऑर्डर पक्का हो रहा है...',
    orderSuccessBanner: 'ऑर्डर पक्का हो गया! नीचे अपना ऑर्डर ट्रैक करें।',
    ordersTitle: 'मेरे एग्रीमार्ट ऑर्डर',
    noOrdersYet: 'आपने अभी तक कोई एग्रीमार्ट ऑर्डर नहीं दिया है।',
    orderNumberLabel: 'ऑर्डर आईडी',
    orderDateLabel: 'ऑर्डर तिथि',
    pointsUsedLabel: 'रिडीम पॉइंट्स',
    discountGivenLabel: 'प्राप्त छूट',
    totalPaidPayableLabel: 'अंतिम राशि',
    paymentStatusLabel: 'भुगतान स्थिति',
    orderStatusLabel: 'ऑर्डर स्थिति',
    deliveryToLabel: 'डिलीवरी पता',
    cancelOrderBtn: 'ऑर्डर रद्द करें',
    confirmCancelPrompt: 'क्या आप इस ऑर्डर को रद्द करके अपने पॉइंट्स वापस पाना चाहते हैं?',
    orderCancelledSuccess: 'ऑर्डर रद्द कर दिया गया और पात्र पॉइंट्स वॉलेट में वापस कर दिए गए।',
    orderStatuses: {
      pending: 'लंबित',
      confirmed: 'पुष्ट',
      processing: 'प्रोसेसिंग',
      shipped: 'भेजा गया',
      delivered: 'डिलीवर हुआ',
      cancelled: 'रद्द',
      refunded: 'रिफंड किया गया',
    },
    paymentStatuses: {
      pending: 'लंबित',
      paid: 'भुगतान हो गया',
      refunded: 'रिफंड किया गया',
    },
    shopWithRewardsCta: 'एग्रीमार्ट में पॉइंट्स से खरीदें',
    voiceAgriMartSample: 'मेरे पॉइंट्स से खाद दिखाओ।',
    openAgriMartAction: 'एग्रीमार्ट खोलें',
    adminTitle: 'एग्रीमार्ट एडमिन प्रबंधन',
    adminAccessRequiredTitle: 'एडमिन सत्यापन आवश्यक',
    adminFirstClaimDesc:
      'अभी तक कोई एडमिन पासकोड सेट नहीं है। उत्पाद, नियम और ऑर्डर प्रबंधित करने के लिए कम से कम 6 अक्षरों का सुरक्षित पासकोड बनाएं।',
    adminVerifyDesc: 'प्रबंधन नियंत्रण खोलने के लिए अपना एडमिन पासकोड दर्ज करें।',
    adminPasscodeLabel: 'एडमिन पासकोड',
    adminClaimBtn: 'एडमिन एक्सेस खोलें',
    adminProductsTab: 'उत्पाद',
    adminOrdersTab: 'ऑर्डर',
    adminSettingsTab: 'रिवॉर्ड नियम',
    adminLedgerTab: 'पॉइंट्स बही',
    addProductBtn: 'उत्पाद जोड़ें',
    editProductBtn: 'संपादित करें',
    deactivateProductBtn: 'निष्क्रिय करें',
    reactivateProductBtn: 'सक्रिय करें',
    uploadImageBtn: 'छवि अपलोड करें',
    saveProductBtn: 'उत्पाद सहेजें',
    saveSettingsBtn: 'नियम सहेजें',
    settingsSavedMsg: 'मार्केटप्लेस नियम अपडेट हो गए।',
  },
};
