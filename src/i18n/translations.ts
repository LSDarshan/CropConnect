import type { LanguageCode, PickupOrDelivery } from '../../shared/types';

export interface TranslationStrings {
  brandName: string;
  tagline: string;
  // Language selection
  chooseLanguageTitle: string;
  chooseLanguageSubtitle: string;
  continueBtn: string;
  switchLanguage: string;
  // Roles & Auth
  signIn: string;
  signOut: string;
  register: string;
  farmerRole: string;
  buyerRole: string;
  buyerPortal: string;
  farmerHome: string;
  fullName: string;
  phoneOrEmail: string;
  phone: string;
  email: string;
  password: string;
  village: string;
  district: string;
  businessName: string;
  businessType: string;
  city: string;
  createAccount: string;
  quickDemoAccess: string;
  demoFarmerLabel: string;
  demoBuyer1Label: string;
  demoBuyer2Label: string;
  demoBuyer3Label: string;
  signInPromptFarmer: string;
  // Farmer Homepage - 3 Primary Actions
  welcomeGreeting: string;
  farmerHomeSubtitle: string;
  actionTalkTitle: string;
  actionTalkDesc: string;
  actionPriceTitle: string;
  actionPriceDesc: string;
  actionSellTitle: string;
  actionSellDesc: string;
  // Secondary Farmer Sections
  navMyCrops: string;
  navBuyerOffers: string;
  navCompletedSales: string;
  navMyRewards: string;
  navHelp: string;
  backHome: string;
  // Voice Assistant
  voiceTitle: string;
  voiceSubtitle: string;
  tapToSpeak: string;
  listeningNow: string;
  stopRecording: string;
  transcribing: string;
  thinking: string;
  youSaid: string;
  editSpeech: string;
  sendCorrected: string;
  replayAudio: string;
  stopAudio: string;
  generatingAudio: string;
  typeQuestionPlaceholder: string;
  askButton: string;
  tryAsking: string;
  sampleQuestions: string[];
  micPermissionDenied: string;
  // Market Prices
  marketTitle: string;
  marketSubtitle: string;
  searchCropPlaceholder: string;
  modalPriceLabel: string;
  mspLabel: string;
  arrivalLabel: string;
  notAvailable: string;
  noMspInDataset: string;
  notReportedOnDate: string;
  reportDateLabel: string;
  sourceLabel: string;
  listenToPrice: string;
  threeDayHistory: string;
  hideDates: string;
  noMatchingCrops: string;
  showAllCrops: string;
  dataTransparencyNote: string;
  // Conversational Crop Listing
  sellTitle: string;
  sellSubtitle: string;
  stepCropQ: string;
  stepQuantityQ: string;
  stepLocationQ: string;
  stepPriceQ: string;
  stepPhotoQ: string;
  marketReferenceHint: string;
  uploadPhotoBtn: string;
  skipPhotoBtn: string;
  reviewListingTitle: string;
  cropLabel: string;
  quantityLabel: string;
  locationLabel: string;
  expectedPriceLabel: string;
  photoLabel: string;
  noPhotoUploaded: string;
  confirmPublishBtn: string;
  editDetailsBtn: string;
  cancelBtn: string;
  nextBtn: string;
  listingPublishedTitle: string;
  listingPublishedDesc: string;
  viewMyCropsBtn: string;
  // My Crops, Offers & Sales
  myCropsTitle: string;
  noCropsYet: string;
  listFirstCropBtn: string;
  buyerOffersTitle: string;
  noOffersYet: string;
  compareWithAiBtn: string;
  comparingOffers: string;
  acceptOfferBtn: string;
  rejectOfferBtn: string;
  confirmAcceptTitle: string;
  confirmAcceptWarning: string;
  confirmAcceptYes: string;
  buyerLabel: string;
  offeredPriceLabel: string;
  quantityRequestedLabel: string;
  deliveryConditionLabel: string;
  offerStatusLabel: string;
  completedSalesTitle: string;
  noSalesYet: string;
  markCompletedBtn: string;
  totalAmountLabel: string;
  // Status labels
  statusOpen: string;
  statusAccepted: string;
  statusCompleted: string;
  statusCancelled: string;
  statusPending: string;
  statusRejected: string;
  statusWithdrawn: string;
  statusConfirmed: string;
  // Delivery labels
  deliveryLabels: Record<PickupOrDelivery, string>;
  // Rewards
  rewardsTitle: string;
  totalPointsLabel: string;
  badgesTitle: string;
  recentRewardsTitle: string;
  shareFeedbackTitle: string;
  feedbackPlaceholder: string;
  submitFeedbackBtn: string;
  feedbackThanks: string;
  badgeNames: Record<string, { title: string; desc: string }>;
  // Help
  helpTitle: string;
  helpSubtitle: string;
  listenGuideBtn: string;
  helpSteps: Array<{ title: string; body: string }>;
  // Buyer Dashboard
  buyerDashTitle: string;
  buyerTabBrowse: string;
  buyerTabMyOffers: string;
  buyerTabAccepted: string;
  filterLocationPlaceholder: string;
  filterMinQtyPlaceholder: string;
  submitOfferBtn: string;
  updateOfferBtn: string;
  withdrawOfferBtn: string;
  farmerExpectedLabel: string;
  notesOptionalLabel: string;
  notificationsTitle: string;
  markAllRead: string;
  noNotifications: string;
  perQuintal: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  'kn-IN': {
    brandName: 'CropConnect',
    tagline: 'ರೈತರು ಮತ್ತು ಖರೀದಿದಾರರ ನೇರ ಮಾರುಕಟ್ಟೆ',
    chooseLanguageTitle: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    chooseLanguageSubtitle: 'ಮಾತನಾಡಿ, ಬೆಲೆ ತಿಳಿಯಿರಿ, ಬೆಳೆ ಮಾರಾಟ ಮಾಡಿ — ತುಂಬಾ ಸುಲಭ.',
    continueBtn: 'ಮುಂದುವರಿಯಿರಿ',
    switchLanguage: 'ಭಾಷೆ',
    signIn: 'ಲಾಗಿನ್',
    signOut: 'ಹೊರಹೋಗಿ',
    register: 'ನೋಂದಣಿ',
    farmerRole: 'ರೈತ',
    buyerRole: 'ಖರೀದಿದಾರ',
    buyerPortal: 'ಖರೀದಿದಾರರ ವಿಭಾಗ',
    farmerHome: 'ರೈತರ ಮುಖಪುಟ',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    phoneOrEmail: 'ಫೋನ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್',
    phone: 'ಫೋನ್ ಸಂಖ್ಯೆ',
    email: 'ಇಮೇಲ್ (ಐಚ್ಛಿಕ)',
    password: 'ಪಾಸ್‌ವರ್ಡ್',
    village: 'ಗ್ರಾಮ',
    district: 'ಜಿಲ್ಲೆ',
    businessName: 'ವ್ಯಾಪಾರದ ಹೆಸರು',
    businessType: 'ವ್ಯಾಪಾರದ ಪ್ರಕಾರ',
    city: 'ನಗರ',
    createAccount: 'ಖಾತೆ ತೆರೆಯಿರಿ',
    quickDemoAccess: 'ತಕ್ಷಣ ಪರೀಕ್ಷಿಸಲು ಖಾತೆ ಆರಿಸಿ',
    demoFarmerLabel: 'ರೈತ: ರಮೇಶ್ ಗೌಡ',
    demoBuyer1Label: 'ಖರೀದಿದಾರ 1: ಅನಿತಾ ಟ್ರೇಡರ್ಸ್',
    demoBuyer2Label: 'ಖರೀದಿದಾರ 2: ಕಾವೇರಿ ಆಗ್ರೋ',
    demoBuyer3Label: 'ಖರೀದಿದಾರ 3: ಡೆಕ್ಕನ್ ಫ್ರೆಶ್',
    signInPromptFarmer: 'ನಿಮ್ಮ ಬೆಳೆ ಮತ್ತು ಆಫರ್ ನೋಡಲು ದಯವಿಟ್ಟು ರೈತರಾಗಿ ಲಾಗಿನ್ ಆಗಿ.',
    welcomeGreeting: 'ನಮಸ್ಕಾರ',
    farmerHomeSubtitle: 'ನಿಮಗೆ ಏನು ಬೇಕು? ಕೆಳಗಿನ ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ.',
    actionTalkTitle: 'CropConnect ಜೊತೆ ಮಾತನಾಡಿ',
    actionTalkDesc: 'ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ — ಬೆಲೆ, ಬೆಳೆ ಮಾರಾಟ ಮತ್ತು ಆಫರ್ ಮಾಹಿತಿ ಪಡೆಯಿರಿ.',
    actionPriceTitle: 'ಬೆಳೆ ಬೆಲೆ ನೋಡಿ',
    actionPriceDesc: 'ಅಧಿಕೃತ ವರದಿಯ ಪ್ರಕಾರ MSP ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ತಿಳಿಯಿರಿ.',
    actionSellTitle: 'ನನ್ನ ಬೆಳೆ ಮಾರಿ',
    actionSellDesc: 'ಸುಲಭವಾಗಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ನಿಮ್ಮ ಬೆಳೆಯನ್ನು ಮಾರಾಟಕ್ಕೆ ಹಾಕಿ.',
    navMyCrops: 'ನನ್ನ ಬೆಳೆಗಳು',
    navBuyerOffers: 'ಖರೀದಿದಾರರ ಆಫರ್',
    navCompletedSales: 'ಪೂರ್ಣಗೊಂಡ ಮಾರಾಟ',
    navMyRewards: 'ನನ್ನ ಬಹುಮಾನಗಳು',
    navHelp: 'ಸಹಾಯ',
    backHome: 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
    voiceTitle: 'CropConnect ಜೊತೆ ಮಾತನಾಡಿ',
    voiceSubtitle: 'ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಕೇಳಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿ',
    listeningNow: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ... ಮುಗಿದಾಗ ನಿಲ್ಲಿಸಿ',
    stopRecording: 'ನಿಲ್ಲಿಸಿ',
    transcribing: 'ನಿಮ್ಮ ಮಾತನ್ನು ಬರೆಯುತ್ತಿದೆ...',
    thinking: 'ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    youSaid: 'ನೀವು ಹೇಳಿದ್ದು',
    editSpeech: 'ತಿದ್ದುಪಡಿ ಮಾಡಿ',
    sendCorrected: 'ಸರಿಪಡಿಸಿ ಕಳುಹಿಸಿ',
    replayAudio: 'ಮತ್ತೆ ಕೇಳಿ',
    stopAudio: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
    generatingAudio: 'ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    typeQuestionPlaceholder: 'ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಇಲ್ಲಿ ಬರೆಯಿರಿ...',
    askButton: 'ಕೇಳಿ',
    tryAsking: 'ಈ ಪ್ರಶ್ನೆಗಳನ್ನು ಒತ್ತಿ ಕೇಳಿ:',
    sampleQuestions: [
      'ನನ್ನ ಟೊಮೇಟೊಗೆ ಎಷ್ಟು ಬೆಲೆ ಇದೆ?',
      'ರಾಗಿ MSP ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಎಷ್ಟು?',
      'ಈರುಳ್ಳಿ ಬೆಲೆ ಎಷ್ಟು ಇದೆ?',
      'ನನ್ನ ಬೆಳೆಗೆ ಬಂದಿರುವ ಆಫರ್ ವಿವರಿಸಿ',
    ],
    micPermissionDenied: 'ಮೈಕ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಬರೆಯಿರಿ.',
    marketTitle: 'ಬೆಳೆ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ',
    marketSubtitle: 'ಅಧಿಕೃತ ಮಾರುಕಟ್ಟೆ ವರದಿಯ ನಿಜವಾದ ದರಗಳು (ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ ₹).',
    searchCropPlaceholder: 'ಟೊಮೇಟೊ, ರಾಗಿ, ಈರುಳ್ಳಿ, ಭತ್ತ ಹುಡುಕಿ...',
    modalPriceLabel: 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ',
    mspLabel: 'MSP (ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆ)',
    arrivalLabel: 'ಆವಕ',
    notAvailable: 'ಲಭ್ಯವಿಲ್ಲ',
    noMspInDataset: 'ಈ ವರದಿಯಲ್ಲಿ MSP ಇಲ್ಲ',
    notReportedOnDate: 'ಈ ದಿನಾಂಕಕ್ಕೆ ವರದಿಯಾಗಿಲ್ಲ',
    reportDateLabel: 'ವರದಿ ದಿನಾಂಕ',
    sourceLabel: 'ಮೂಲ',
    listenToPrice: 'ಬೆಲೆ ಕೇಳಿ',
    threeDayHistory: '3 ದಿನಗಳ ಬೆಲೆ',
    hideDates: 'ಮುಚ್ಚಿ',
    noMatchingCrops: 'ಈ ಹೆಸರಿನ ಬೆಳೆ ವರದಿಯಲ್ಲಿ ಸಿಗಲಿಲ್ಲ.',
    showAllCrops: 'ಎಲ್ಲಾ ಬೆಳೆಗಳನ್ನು ತೋರಿಸಿ',
    dataTransparencyNote:
      'ಈ ವರದಿಯಲ್ಲಿ ಜಿಲ್ಲಾ ಅಥವಾ ಮಂಡಿ ಹೆಸರು ಇಲ್ಲ. ಕೇವಲ ಅಧಿಕೃತ ವರದಿಯ ಬೆಲೆಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಲಾಗುತ್ತದೆ.',
    sellTitle: 'ನನ್ನ ಬೆಳೆ ಮಾರಿ',
    sellSubtitle: 'ಒಂದೊಂದಾಗಿ ಸರಳ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ — ಮಾತನಾಡಿ ಅಥವಾ ಒತ್ತಿ.',
    stepCropQ: 'ನೀವು ಯಾವ ಬೆಳೆಯನ್ನು ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?',
    stepQuantityQ: 'ನಿಮ್ಮ ಹತ್ತಿರ ಎಷ್ಟು ಬೆಳೆ ಇದೆ? (ಉದಾ: 500 ಕೆಜಿ ಅಥವಾ 5 ಕ್ವಿಂಟಲ್)',
    stepLocationQ: 'ನೀವು ಯಾವ ಗ್ರಾಮ ಅಥವಾ ಜಿಲ್ಲೆಯಿಂದ ಬಂದಿದ್ದೀರಿ?',
    stepPriceQ: 'ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ ನೀವು ಎಷ್ಟು ಬೆಲೆ ನಿರೀಕ್ಷಿಸುತ್ತಿದ್ದೀರಿ? (₹)',
    stepPhotoQ: 'ಬೆಳೆಯ ಫೋಟೋ ಸೇರಿಸಲು ಬಯಸುತ್ತೀರಾ?',
    marketReferenceHint: 'ಅಧಿಕೃತ ವರದಿಯ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ',
    uploadPhotoBtn: 'ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ',
    skipPhotoBtn: 'ಫೋಟೋ ಇಲ್ಲದೆ ಮುಂದುವರಿಯಿರಿ',
    reviewListingTitle: 'ಪ್ರಕಟಿಸುವ ಮೊದಲು ವಿವರ ಪರಿಶೀಲಿಸಿ',
    cropLabel: 'ಬೆಳೆ',
    quantityLabel: 'ಪ್ರಮಾಣ',
    locationLabel: 'ಸ್ಥಳ',
    expectedPriceLabel: 'ನಿರೀಕ್ಷಿತ ಬೆಲೆ',
    photoLabel: 'ಬೆಳೆಯ ಫೋಟೋ',
    noPhotoUploaded: 'ಫೋಟೋ ಸೇರಿಸಿಲ್ಲ',
    confirmPublishBtn: 'ದೃಢೀಕರಿಸಿ ಮತ್ತು ಪ್ರಕಟಿಸಿ',
    editDetailsBtn: 'ಬದಲಾಯಿಸಿ',
    cancelBtn: 'ರದ್ದುಮಾಡಿ',
    nextBtn: 'ಮುಂದೆ',
    listingPublishedTitle: 'ನಿಮ್ಮ ಬೆಳೆ ಯಶಸ್ವಿಯಾಗಿ ಪ್ರಕಟವಾಗಿದೆ!',
    listingPublishedDesc: 'ಖರೀದಿದಾರರು ಈಗ ಆಫರ್ ಕಳುಹಿಸಬಹುದು. ನಿಮಗೆ +30 ಬಹುಮಾನ ಅಂಕ ಸಿಕ್ಕಿದೆ.',
    viewMyCropsBtn: 'ನನ್ನ ಬೆಳೆಗಳನ್ನು ನೋಡಿ',
    myCropsTitle: 'ನನ್ನ ಬೆಳೆಗಳು',
    noCropsYet: 'ನೀವು ಇನ್ನೂ ಯಾವುದೇ ಬೆಳೆ ಪ್ರಕಟಿಸಿಲ್ಲ.',
    listFirstCropBtn: 'ಮೊದಲ ಬೆಳೆ ಪ್ರಕಟಿಸಿ',
    buyerOffersTitle: 'ಖರೀದಿದಾರರ ಆಫರ್‌ಗಳು',
    noOffersYet: 'ಇನ್ನೂ ಯಾವುದೇ ಖರೀದಿದಾರರ ಆಫರ್ ಬಂದಿಲ್ಲ.',
    compareWithAiBtn: 'ಆಫರ್‌ಗಳನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಿ',
    comparingOffers: 'ಆಫರ್ ಹೋಲಿಕೆ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    acceptOfferBtn: 'ಆಫರ್ ಒಪ್ಪಿಕೊಳ್ಳಿ',
    rejectOfferBtn: 'ತಿರಸ್ಕರಿಸಿ',
    confirmAcceptTitle: 'ಈ ಆಫರ್ ಅನ್ನು ದೃಢೀಕರಿಸಬೇಕೆ?',
    confirmAcceptWarning:
      'ನೀವು ಒಪ್ಪಿಕೊಂಡ ನಂತರ ಈ ಬೆಳೆಯ ಮಾರಾಟ ದೃಢವಾಗುತ್ತದೆ ಮತ್ತು ಉಳಿದ ಆಫರ್‌ಗಳು ಮುಚ್ಚಲ್ಪಡುತ್ತವೆ.',
    confirmAcceptYes: 'ಹೌದು, ಒಪ್ಪಿಕೊಳ್ಳಿ',
    buyerLabel: 'ಖರೀದಿದಾರ',
    offeredPriceLabel: 'ನೀಡಿದ ಬೆಲೆ',
    quantityRequestedLabel: 'ಕೇಳಿದ ಪ್ರಮಾಣ',
    deliveryConditionLabel: 'ಸಾಗಾಣಿಕೆ / ಪಿಕಪ್',
    offerStatusLabel: 'ಸ್ಥಿತಿ',
    completedSalesTitle: 'ಪೂರ್ಣಗೊಂಡ ಮತ್ತು ದೃಢವಾದ ಮಾರಾಟ',
    noSalesYet: 'ಇನ್ನೂ ಯಾವುದೇ ಮಾರಾಟ ನಡೆದಿಲ್ಲ.',
    markCompletedBtn: 'ಮಾರಾಟ ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಿ (+100 ಅಂಕ)',
    totalAmountLabel: 'ಒಟ್ಟು ಮೊತ್ತ',
    statusOpen: 'ತೆರೆದಿದೆ',
    statusAccepted: 'ಒಪ್ಪಿಕೊಂಡಿದೆ',
    statusCompleted: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    statusCancelled: 'ರದ್ದಾಗಿದೆ',
    statusPending: 'ಬಾಕಿ ಇದೆ',
    statusRejected: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
    statusWithdrawn: 'ಹಿಂಪಡೆಯಲಾಗಿದೆ',
    statusConfirmed: 'ದೃಢವಾಗಿದೆ',
    deliveryLabels: {
      farm_pickup: 'ಜಮೀನಿನಿಂದ ನೇರ ಪಿಕಪ್',
      market_delivery: 'ಮಾರುಕಟ್ಟೆ ಕೇಂದ್ರಕ್ಕೆ ತಲುಪಿಸುವಿಕೆ',
      shared_transport: 'ಹಂಚಿದ ಸಾಗಾಣಿಕೆ',
    },
    rewardsTitle: 'ನನ್ನ ಬಹುಮಾನಗಳು',
    totalPointsLabel: 'ಒಟ್ಟು ಬಹುಮಾನ ಅಂಕಗಳು',
    badgesTitle: 'ಸಾಧನೆ ಬ್ಯಾಡ್ಜ್‌ಗಳು',
    recentRewardsTitle: 'ಇತ್ತೀಚಿನ ಬಹುಮಾನಗಳು',
    shareFeedbackTitle: 'ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ಹಂಚಿಕೊಳ್ಳಿ (+20 ಅಂಕ)',
    feedbackPlaceholder: 'CropConnect ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಿತು?',
    submitFeedbackBtn: 'ಅಭಿಪ್ರಾಯ ಕಳುಹಿಸಿ',
    feedbackThanks: 'ಧನ್ಯವಾದಗಳು! ನಿಮಗೆ +20 ಅಂಕ ಸಿಕ್ಕಿದೆ.',
    badgeNames: {
      welcome_farmer: { title: 'ಸ್ವಾಗತ ರೈತ', desc: 'CropConnect ನೋಂದಣಿ ಪೂರ್ಣಗೊಂಡಿದೆ' },
      first_listing: { title: 'ಮೊದಲ ಬೆಳೆ ಪಟ್ಟಿ', desc: 'ಮೊದಲ ಬೆಳೆಯನ್ನು ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಪ್ರಕಟಿಸಲಾಗಿದೆ' },
      direct_seller: { title: 'ನೇರ ಮಾರಾಟಗಾರ', desc: 'ಖರೀದಿದಾರರೊಂದಿಗೆ ನೇರ ಮಾರಾಟ ಪೂರ್ಣಗೊಂಡಿದೆ' },
      community_voice: { title: 'ರೈತ ಧ್ವನಿ', desc: 'ಮೌಲ್ಯಯುತ ಅಭಿಪ್ರಾಯ ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ' },
    },
    helpTitle: 'ಸಹಾಯ ಮಾರ್ಗದರ್ಶಿ',
    helpSubtitle: 'CropConnect ಬಳಸುವ 3 ಸುಲಭ ಹಂತಗಳು',
    listenGuideBtn: 'ಮಾರ್ಗದರ್ಶಿ ಕೇಳಿ',
    helpSteps: [
      {
        title: '1. ಬೆಲೆ ತಿಳಿಯಿರಿ',
        body: '“ಬೆಳೆ ಬೆಲೆ ನೋಡಿ” ಒತ್ತಿ ಅಥವಾ ಮೈಕ್‌ನಲ್ಲಿ “ಟೊಮೇಟೊ ಬೆಲೆ ಎಷ್ಟು?” ಎಂದು ಕೇಳಿ.',
      },
      {
        title: '2. ಬೆಳೆ ಮಾರಾಟಕ್ಕೆ ಹಾಕಿ',
        body: '“ನನ್ನ ಬೆಳೆ ಮಾರಿ” ಒತ್ತಿ ಬೆಳೆ, ಪ್ರಮಾಣ, ಊರು ಮತ್ತು ನಿರೀಕ್ಷಿತ ಬೆಲೆ ಹೇಳಿ.',
      },
      {
        title: '3. ಉತ್ತಮ ಆಫರ್ ಆರಿಸಿ',
        body: 'ಹಲವು ಖರೀದಿದಾರರ ಆಫರ್ ಹೋಲಿಸಿ, ಸಾಗಾಣಿಕೆ ನೋಡಿ, ನಿಮಗೆ ಇಷ್ಟವಾದದ್ದನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ.',
      },
    ],
    buyerDashTitle: 'ಖರೀದಿದಾರರ ಮಾರುಕಟ್ಟೆ',
    buyerTabBrowse: 'ಲಭ್ಯವಿರುವ ಬೆಳೆಗಳು',
    buyerTabMyOffers: 'ನನ್ನ ಆಫರ್‌ಗಳು',
    buyerTabAccepted: 'ಒಪ್ಪಿಕೊಂಡ ಡೀಲ್‌ಗಳು',
    filterLocationPlaceholder: 'ಜಿಲ್ಲೆ ಅಥವಾ ಊರು...',
    filterMinQtyPlaceholder: 'ಕನಿಷ್ಠ ಕೆಜಿ',
    submitOfferBtn: 'ಆಫರ್ ಕಳುಹಿಸಿ',
    updateOfferBtn: 'ಆಫರ್ ಬದಲಿಸಿ',
    withdrawOfferBtn: 'ಆಫರ್ ಹಿಂಪಡೆಯಿರಿ',
    farmerExpectedLabel: 'ರೈತರ ನಿರೀಕ್ಷಿತ ಬೆಲೆ',
    notesOptionalLabel: 'ಹೆಚ್ಚುವರಿ ಸೂಚನೆ (ಐಚ್ಛಿಕ)',
    notificationsTitle: 'ಸೂಚನೆಗಳು',
    markAllRead: 'ಎಲ್ಲಾ ಓದಿದ್ದೇನೆ',
    noNotifications: 'ಹೊಸ ಸೂಚನೆಗಳಿಲ್ಲ.',
    perQuintal: 'ಪ್ರತಿ ಕ್ವಿಂಟಲ್',
  },

  'hi-IN': {
    brandName: 'CropConnect',
    tagline: 'किसानों और खरीदारों का सीधा बाज़ार',
    chooseLanguageTitle: 'अपनी भाषा चुनें',
    chooseLanguageSubtitle: 'बोलें, भाव जानें और अपनी फसल सीधे बेचें — बिल्कुल आसान।',
    continueBtn: 'आगे बढ़ें',
    switchLanguage: 'भाषा',
    signIn: 'लॉगिन',
    signOut: 'लॉगआउट',
    register: 'रजिस्टर करें',
    farmerRole: 'किसान',
    buyerRole: 'खरीदार',
    buyerPortal: 'खरीदार डैशबोर्ड',
    farmerHome: 'किसान होम',
    fullName: 'पूरा नाम',
    phoneOrEmail: 'फ़ोन नंबर या ईमेल',
    phone: 'फ़ोन नंबर',
    email: 'ईमेल (वैकल्पिक)',
    password: 'पासवर्ड',
    village: 'गाँव',
    district: 'ज़िला',
    businessName: 'व्यापार का नाम',
    businessType: 'व्यापार का प्रकार',
    city: 'शहर',
    createAccount: 'खाता बनाएँ',
    quickDemoAccess: 'तुरंत आज़माने के लिए खाता चुनें',
    demoFarmerLabel: 'किसान: रमेश गौड़ा',
    demoBuyer1Label: 'खरीदार 1: अनीता ट्रेडर्स',
    demoBuyer2Label: 'खरीदार 2: कावेरी एग्रो',
    demoBuyer3Label: 'खरीदार 3: डेक्कन फ्रेश',
    signInPromptFarmer: 'अपनी फसलें और ऑफर देखने के लिए किसान के रूप में लॉगिन करें।',
    welcomeGreeting: 'नमस्ते',
    farmerHomeSubtitle: 'आप क्या करना चाहते हैं? नीचे बड़ा बटन दबाएँ।',
    actionTalkTitle: 'CropConnect से बात करें',
    actionTalkDesc: 'हिन्दी में बोलें — फसल का भाव, बिक्री और ऑफर की जानकारी पाएँ।',
    actionPriceTitle: 'फसल का भाव देखें',
    actionPriceDesc: 'आधिकारिक रिपोर्ट से MSP और बाज़ार भाव तुरंत जानें।',
    actionSellTitle: 'मेरी फसल बेचें',
    actionSellDesc: 'बोलकर या दबाकर आसान कदमों में अपनी फसल बाज़ार में डालें।',
    navMyCrops: 'मेरी फसलें',
    navBuyerOffers: 'खरीदार के ऑफर',
    navCompletedSales: 'पूरी हुई बिक्री',
    navMyRewards: 'मेरे इनाम',
    navHelp: 'मदद',
    backHome: 'होम पर वापस जाएँ',
    voiceTitle: 'CropConnect से बात करें',
    voiceSubtitle: 'माइक दबाकर अपना सवाल पूछें या नीचे लिखें।',
    tapToSpeak: 'बोलने के लिए दबाएँ',
    listeningNow: 'सुन रहे हैं... बोलना खत्म होने पर रोकें',
    stopRecording: 'रोकें',
    transcribing: 'आपकी आवाज़ लिख रहे हैं...',
    thinking: 'जवाब तैयार हो रहा है...',
    youSaid: 'आपने कहा',
    editSpeech: 'सुधारें',
    sendCorrected: 'सुधारकर भेजें',
    replayAudio: 'फिर से सुनें',
    stopAudio: 'आवाज़ रोकें',
    generatingAudio: 'आवाज़ तैयार हो रही है...',
    typeQuestionPlaceholder: 'अपना सवाल यहाँ लिखें...',
    askButton: 'पूछें',
    tryAsking: 'ये सवाल दबाकर पूछें:',
    sampleQuestions: [
      'आज टमाटर का क्या भाव है?',
      'गेहूँ का MSP और बाज़ार भाव क्या है?',
      'प्याज का भाव बताओ',
      'मेरी फसल पर आए खरीदार ऑफर समझाओ',
    ],
    micPermissionDenied: 'माइक की अनुमति नहीं मिली। कृपया नीचे टाइप करके पूछें।',
    marketTitle: 'फसल बाज़ार भाव',
    marketSubtitle: 'आधिकारिक रिपोर्ट के वास्तविक भाव (₹ प्रति क्विंटल)।',
    searchCropPlaceholder: 'टमाटर, प्याज, गेहूँ, धान खोजें...',
    modalPriceLabel: 'बाज़ार भाव (मॉडल)',
    mspLabel: 'MSP (न्यूनतम समर्थन मूल्य)',
    arrivalLabel: 'आवक',
    notAvailable: 'उपलब्ध नहीं',
    noMspInDataset: 'इस रिपोर्ट में MSP नहीं है',
    notReportedOnDate: 'इस तारीख का भाव दर्ज नहीं',
    reportDateLabel: 'रिपोर्ट तारीख',
    sourceLabel: 'स्रोत',
    listenToPrice: 'भाव सुनें',
    threeDayHistory: '3 दिन के भाव',
    hideDates: 'बंद करें',
    noMatchingCrops: 'इस नाम की फसल रिपोर्ट में नहीं मिली।',
    showAllCrops: 'सभी फसलें दिखाएँ',
    dataTransparencyNote:
      'इस रिपोर्ट में ज़िले या मंडी के नाम नहीं दिए गए हैं। केवल आधिकारिक रिपोर्ट के भाव दिखाए जाते हैं।',
    sellTitle: 'मेरी फसल बेचें',
    sellSubtitle: 'एक-एक आसान सवाल का जवाब दें — बोलकर या दबाकर।',
    stepCropQ: 'आप कौन-सी फसल बेचना चाहते हैं?',
    stepQuantityQ: 'आपके पास कितनी फसल है? (जैसे: 500 किलो या 5 क्विंटल)',
    stepLocationQ: 'आप किस गाँव या ज़िले से हैं?',
    stepPriceQ: 'आप प्रति क्विंटल कितना भाव चाहते हैं? (₹)',
    stepPhotoQ: 'क्या आप फसल की फ़ोटो अपलोड करना चाहते हैं?',
    marketReferenceHint: 'आधिकारिक रिपोर्ट का बाज़ार भाव',
    uploadPhotoBtn: 'फ़ोटो चुनें',
    skipPhotoBtn: 'फ़ोटो के बिना आगे बढ़ें',
    reviewListingTitle: 'प्रकाशित करने से पहले विवरण जाँचें',
    cropLabel: 'फसल',
    quantityLabel: 'मात्रा',
    locationLabel: 'स्थान',
    expectedPriceLabel: 'अपेक्षित भाव',
    photoLabel: 'फसल की फ़ोटो',
    noPhotoUploaded: 'कोई फ़ोटो नहीं जोड़ी गई',
    confirmPublishBtn: 'पुष्टि करें और प्रकाशित करें',
    editDetailsBtn: 'बदलें',
    cancelBtn: 'रद्द करें',
    nextBtn: 'आगे',
    listingPublishedTitle: 'आपकी फसल सफलतापूर्वक प्रकाशित हो गई!',
    listingPublishedDesc: 'खरीदार अब आपको ऑफर भेज सकते हैं। आपको +30 इनाम अंक मिले हैं।',
    viewMyCropsBtn: 'मेरी फसलें देखें',
    myCropsTitle: 'मेरी फसलें',
    noCropsYet: 'आपने अभी कोई फसल नहीं डाली है।',
    listFirstCropBtn: 'पहली फसल बेचने के लिए डालें',
    buyerOffersTitle: 'खरीदार के ऑफर',
    noOffersYet: 'अभी कोई खरीदार ऑफर नहीं आया है।',
    compareWithAiBtn: 'ऑफर आसान भाषा में समझाएँ',
    comparingOffers: 'ऑफर की तुलना तैयार हो रही है...',
    acceptOfferBtn: 'ऑफर स्वीकार करें',
    rejectOfferBtn: 'अस्वीकार करें',
    confirmAcceptTitle: 'क्या आप यह ऑफर स्वीकार करना चाहते हैं?',
    confirmAcceptWarning:
      'स्वीकार करने पर यह सौदा पक्का हो जाएगा और इस फसल के बाकी ऑफर बंद हो जाएँगे।',
    confirmAcceptYes: 'हाँ, स्वीकार करें',
    buyerLabel: 'खरीदार',
    offeredPriceLabel: 'ऑफर भाव',
    quantityRequestedLabel: 'माँगी गई मात्रा',
    deliveryConditionLabel: 'पिकअप / डिलीवरी',
    offerStatusLabel: 'स्थिति',
    completedSalesTitle: 'पूरी हुई और पक्की बिक्री',
    noSalesYet: 'अभी तक कोई बिक्री नहीं हुई है।',
    markCompletedBtn: 'बिक्री पूरी हुई दर्ज करें (+100 अंक)',
    totalAmountLabel: 'कुल राशि',
    statusOpen: 'खुला है',
    statusAccepted: 'स्वीकृत',
    statusCompleted: 'पूरा हुआ',
    statusCancelled: 'रद्द',
    statusPending: 'लंबित',
    statusRejected: 'अस्वीकृत',
    statusWithdrawn: 'वापस लिया',
    statusConfirmed: 'पक्का हुआ',
    deliveryLabels: {
      farm_pickup: 'खेत से सीधा पिकअप',
      market_delivery: 'बाज़ार केंद्र पर डिलीवरी',
      shared_transport: 'साझा परिवहन',
    },
    rewardsTitle: 'मेरे इनाम',
    totalPointsLabel: 'कुल इनाम अंक',
    badgesTitle: 'उपलब्धि बैज',
    recentRewardsTitle: 'हाल के इनाम',
    shareFeedbackTitle: 'अपना सुझाव दें (+20 अंक)',
    feedbackPlaceholder: 'CropConnect ने आपकी कैसे मदद की?',
    submitFeedbackBtn: 'सुझाव भेजें',
    feedbackThanks: 'धन्यवाद! आपको +20 अंक मिले हैं।',
    badgeNames: {
      welcome_farmer: { title: 'स्वागत किसान', desc: 'CropConnect पर पंजीकरण पूरा किया' },
      first_listing: { title: 'पहली फसल सूची', desc: 'पहली फसल बाज़ार में प्रकाशित की' },
      direct_seller: { title: 'सीधे विक्रेता', desc: 'खरीदार को सीधी बिक्री पूरी की' },
      community_voice: { title: 'किसान आवाज़', desc: 'उपयोगी सुझाव साझा किया' },
    },
    helpTitle: 'मदद गाइड',
    helpSubtitle: 'CropConnect उपयोग करने के 3 आसान कदम',
    listenGuideBtn: 'गाइड सुनें',
    helpSteps: [
      {
        title: '1. फसल का भाव जानें',
        body: '“फसल का भाव देखें” दबाएँ या माइक में पूछें “आज टमाटर का क्या भाव है?”',
      },
      {
        title: '2. अपनी फसल डालें',
        body: '“मेरी फसल बेचें” दबाएँ और फसल, मात्रा, गाँव और भाव बताकर पुष्टि करें।',
      },
      {
        title: '3. सबसे अच्छा ऑफर चुनें',
        body: 'खरीदारों के ऑफर की तुलना करें, पिकअप शर्तें देखें और खुद फैसला लेकर स्वीकार करें।',
      },
    ],
    buyerDashTitle: 'खरीदार बाज़ार',
    buyerTabBrowse: 'उपलब्ध फसलें',
    buyerTabMyOffers: 'मेरे ऑफर',
    buyerTabAccepted: 'स्वीकृत सौदे',
    filterLocationPlaceholder: 'ज़िला या गाँव...',
    filterMinQtyPlaceholder: 'न्यूनतम किलो',
    submitOfferBtn: 'ऑफर भेजें',
    updateOfferBtn: 'ऑफर बदलें',
    withdrawOfferBtn: 'ऑफर वापस लें',
    farmerExpectedLabel: 'किसान का अपेक्षित भाव',
    notesOptionalLabel: 'अतिरिक्त नोट (वैकल्पिक)',
    notificationsTitle: 'सूचनाएँ',
    markAllRead: 'सभी पढ़ा हुआ करें',
    noNotifications: 'कोई नई सूचना नहीं है।',
    perQuintal: 'प्रति क्विंटल',
  },

  'en-IN': {
    brandName: 'CropConnect',
    tagline: 'Direct farmer-to-buyer agricultural marketplace',
    chooseLanguageTitle: 'Choose your language',
    chooseLanguageSubtitle: 'Speak, check verified prices, and sell directly to competing buyers.',
    continueBtn: 'Continue',
    switchLanguage: 'Language',
    signIn: 'Sign in',
    signOut: 'Sign out',
    register: 'Register',
    farmerRole: 'Farmer',
    buyerRole: 'Buyer',
    buyerPortal: 'Buyer Marketplace',
    farmerHome: 'Farmer Home',
    fullName: 'Full name',
    phoneOrEmail: 'Phone number or email',
    phone: 'Phone number',
    email: 'Email (optional)',
    password: 'Password',
    village: 'Village',
    district: 'District',
    businessName: 'Business name',
    businessType: 'Business type',
    city: 'City',
    createAccount: 'Create account',
    quickDemoAccess: 'Quick sign-in with demo account',
    demoFarmerLabel: 'Farmer: Ramesh Gowda',
    demoBuyer1Label: 'Buyer 1: Anitha Fresh Traders',
    demoBuyer2Label: 'Buyer 2: Kaveri Agro Mart',
    demoBuyer3Label: 'Buyer 3: Deccan Fresh Produce',
    signInPromptFarmer: 'Sign in as a farmer to manage your crops, offers, and rewards.',
    welcomeGreeting: 'Welcome',
    farmerHomeSubtitle: 'What would you like to do today? Tap any big button below.',
    actionTalkTitle: 'Talk to CropConnect',
    actionTalkDesc: 'Ask by voice in Kannada, Hindi, or English for prices, listing help, or offers.',
    actionPriceTitle: 'Check Crop Price',
    actionPriceDesc: 'View verified MSP, modal market prices, arrivals, and report dates.',
    actionSellTitle: 'Sell My Crops',
    actionSellDesc: 'Answer 4 simple guided steps by voice or touch to publish your crop.',
    navMyCrops: 'My Crops',
    navBuyerOffers: 'Buyer Offers',
    navCompletedSales: 'Completed Sales',
    navMyRewards: 'My Rewards',
    navHelp: 'Help',
    backHome: 'Back to Home',
    voiceTitle: 'Talk to CropConnect',
    voiceSubtitle: 'Press the microphone button to speak, or type your question below.',
    tapToSpeak: 'Tap to speak',
    listeningNow: 'Listening... tap Stop when finished',
    stopRecording: 'Stop recording',
    transcribing: 'Understanding your voice...',
    thinking: 'Preparing answer...',
    youSaid: 'Recognized speech',
    editSpeech: 'Correct speech',
    sendCorrected: 'Send corrected question',
    replayAudio: 'Replay audio',
    stopAudio: 'Stop audio',
    generatingAudio: 'Preparing audio...',
    typeQuestionPlaceholder: 'Type your question here...',
    askButton: 'Ask',
    tryAsking: 'Tap a quick question:',
    sampleQuestions: [
      'What is the latest Tomato price?',
      'Compare Ragi MSP and market price',
      'What is the Onion modal price?',
      'Explain my current buyer offers',
    ],
    micPermissionDenied: 'Microphone permission was not granted. You can type your question below.',
    marketTitle: 'Crop Market Prices',
    marketSubtitle: 'Verified figures from the uploaded market report (INR per quintal).',
    searchCropPlaceholder: 'Search Tomato, Ragi, Onion, Cotton, ಟೊಮೇಟೊ, टमाटर...',
    modalPriceLabel: 'Modal Price',
    mspLabel: 'MSP (Support Price)',
    arrivalLabel: 'Arrival',
    notAvailable: 'Not available',
    noMspInDataset: 'No MSP listed in dataset',
    notReportedOnDate: 'Not reported on this date',
    reportDateLabel: 'Report date',
    sourceLabel: 'Source',
    listenToPrice: 'Listen to price',
    threeDayHistory: '3-day history',
    hideDates: 'Hide dates',
    noMatchingCrops: 'No matching crops found in this market report.',
    showAllCrops: 'Show all crops',
    dataTransparencyNote:
      'This report contains aggregated market figures only — district and individual mandi names are not included and are never invented.',
    sellTitle: 'Sell My Crops',
    sellSubtitle: 'Answer one simple question at a time using voice or touch.',
    stepCropQ: 'Which crop do you want to sell?',
    stepQuantityQ: 'How much do you have? (e.g., 500 kg or 5 quintals)',
    stepLocationQ: 'Which village or district are you from?',
    stepPriceQ: 'What price are you expecting per quintal? (₹)',
    stepPhotoQ: 'Would you like to upload a crop photo?',
    marketReferenceHint: 'Verified report modal price',
    uploadPhotoBtn: 'Choose crop photo',
    skipPhotoBtn: 'Continue without photo',
    reviewListingTitle: 'Review and confirm your crop listing',
    cropLabel: 'Crop',
    quantityLabel: 'Quantity',
    locationLabel: 'Location',
    expectedPriceLabel: 'Expected price',
    photoLabel: 'Crop photo',
    noPhotoUploaded: 'No photo added',
    confirmPublishBtn: 'Confirm & Publish Listing',
    editDetailsBtn: 'Edit details',
    cancelBtn: 'Cancel',
    nextBtn: 'Next',
    listingPublishedTitle: 'Your crop listing is live!',
    listingPublishedDesc: 'Buyers can now submit competing offers. You earned +30 reward points.',
    viewMyCropsBtn: 'View My Crops',
    myCropsTitle: 'My Crops',
    noCropsYet: 'You have not listed any crops yet.',
    listFirstCropBtn: 'List your first crop',
    buyerOffersTitle: 'Buyer Offers',
    noOffersYet: 'No buyer offers received yet.',
    compareWithAiBtn: 'Explain & compare offers',
    comparingOffers: 'Comparing buyer offers...',
    acceptOfferBtn: 'Accept Offer',
    rejectOfferBtn: 'Reject',
    confirmAcceptTitle: 'Confirm accepting this buyer offer?',
    confirmAcceptWarning:
      'Once you confirm, the deal will be confirmed with this buyer and other pending offers on this crop will close.',
    confirmAcceptYes: 'Yes, confirm acceptance',
    buyerLabel: 'Buyer',
    offeredPriceLabel: 'Offered price',
    quantityRequestedLabel: 'Quantity requested',
    deliveryConditionLabel: 'Pickup or delivery',
    offerStatusLabel: 'Status',
    completedSalesTitle: 'Confirmed & Completed Sales',
    noSalesYet: 'No sales confirmed yet.',
    markCompletedBtn: 'Mark Sale Completed (+100 pts)',
    totalAmountLabel: 'Total amount',
    statusOpen: 'Open',
    statusAccepted: 'Accepted',
    statusCompleted: 'Completed',
    statusCancelled: 'Cancelled',
    statusPending: 'Pending',
    statusRejected: 'Rejected',
    statusWithdrawn: 'Withdrawn',
    statusConfirmed: 'Confirmed',
    deliveryLabels: {
      farm_pickup: 'Direct Farm Pickup',
      market_delivery: 'Market Hub Delivery',
      shared_transport: 'Shared Transport',
    },
    rewardsTitle: 'My Rewards',
    totalPointsLabel: 'Total reward points',
    badgesTitle: 'Achievement badges',
    recentRewardsTitle: 'Recent rewards',
    shareFeedbackTitle: 'Share feedback (+20 pts)',
    feedbackPlaceholder: 'How has CropConnect helped you sell your crops?',
    submitFeedbackBtn: 'Submit feedback',
    feedbackThanks: 'Thank you! You earned +20 reward points.',
    badgeNames: {
      welcome_farmer: { title: 'Welcome Farmer', desc: 'Completed CropConnect registration' },
      first_listing: { title: 'First Harvest Listed', desc: 'Published your first crop listing' },
      direct_seller: { title: 'Direct Seller', desc: 'Completed a direct sale with a buyer' },
      community_voice: { title: 'Community Voice', desc: 'Shared helpful farmer feedback' },
    },
    helpTitle: 'Help Guide',
    helpSubtitle: '3 simple steps to use CropConnect',
    listenGuideBtn: 'Listen to guide',
    helpSteps: [
      {
        title: '1. Check Crop Prices',
        body: 'Tap "Check Crop Price" or press the mic and ask for Tomato, Ragi, Onion, or any listed crop.',
      },
      {
        title: '2. List Your Harvest',
        body: 'Tap "Sell My Crops" and answer four simple questions about your crop, quantity, village, and expected price.',
      },
      {
        title: '3. Compare & Accept Buyer Offers',
        body: 'Review multiple buyer offers, compare price per quintal and pickup terms, and personally confirm your choice.',
      },
    ],
    buyerDashTitle: 'Buyer Marketplace',
    buyerTabBrowse: 'Available Crops',
    buyerTabMyOffers: 'My Offers',
    buyerTabAccepted: 'Accepted Deals',
    filterLocationPlaceholder: 'District or village...',
    filterMinQtyPlaceholder: 'Min kg',
    submitOfferBtn: 'Submit Buyer Offer',
    updateOfferBtn: 'Update Offer',
    withdrawOfferBtn: 'Withdraw Offer',
    farmerExpectedLabel: 'Farmer expected price',
    notesOptionalLabel: 'Pickup / delivery notes (optional)',
    notificationsTitle: 'Notifications',
    markAllRead: 'Mark all read',
    noNotifications: 'No notifications yet.',
    perQuintal: 'per quintal',
  },
};
