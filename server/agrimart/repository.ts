import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AgriMartAdminStatus,
  AgriMartCartItem,
  AgriMartCartSummary,
  AgriMartCategory,
  AgriMartMarketplaceSettings,
  AgriMartOrder,
  AgriMartOrderItem,
  AgriMartOrderStatus,
  AgriMartPaymentMethod,
  AgriMartPaymentStatus,
  AgriMartProduct,
  AgriMartWalletSummary,
} from '../../shared/types.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { recordAuditLog } from '../db/repositories/audit.ts';
import { createNotification } from '../db/repositories/notifications.ts';
import {
  getFarmerRewardBalanceBreakdown,
  listUnifiedRewardTransactions,
} from '../db/repositories/rewards.ts';
import {
  calculateEquivalentDiscountInr,
  computeAgriMartCheckoutQuote,
  roundInr,
} from './redemption.ts';

interface RawCategoryRow {
  id: number;
  slug: string;
  name_en: string;
  name_kn: string;
  name_hi: string;
  description_en: string;
  sort_order: number;
  is_active: number;
  product_count?: number;
}

interface RawProductRow {
  id: number;
  sku: string;
  category_id: number;
  category_slug: string;
  category_name_en: string;
  category_name_kn: string;
  category_name_hi: string;
  name_en: string;
  name_kn: string;
  name_hi: string;
  description_en: string;
  description_kn: string;
  description_hi: string;
  unit_label: string;
  original_price_inr: number;
  sale_price_inr: number;
  max_redeemable_points: number | null;
  stock_quantity: number;
  rating: number | null;
  rating_count: number;
  image_url: string;
  is_demo: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface RawSettingsRow {
  points_per_unit: number;
  discount_inr_per_unit: number;
  min_redeem_points: number;
  max_discount_percent: number;
  delivery_charge_inr: number;
  free_delivery_threshold_inr: number;
  cod_enabled: number;
  admin_passcode_hash: string | null;
  updated_at: string;
}

interface RawOrderRow {
  id: number;
  order_number: string;
  user_id: number;
  farmer_name: string;
  subtotal_inr: number;
  delivery_charges_inr: number;
  points_redeemed: number;
  reward_discount_inr: number;
  final_payable_inr: number;
  payment_method: AgriMartPaymentMethod;
  payment_status: AgriMartPaymentStatus;
  order_status: AgriMartOrderStatus;
  recipient_name: string;
  recipient_phone: string;
  delivery_address: string;
  village_or_city: string;
  district: string;
  pincode: string;
  notes: string;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
}

interface RawOrderItemRow {
  id: number;
  order_id: number;
  product_id: number;
  product_name_en: string;
  product_name_kn: string;
  product_name_hi: string;
  unit_label: string;
  unit_price_inr: number;
  quantity: number;
  line_total_inr: number;
  image_url: string;
}

const ALLOWED_ORDER_TRANSITIONS: Record<AgriMartOrderStatus, AgriMartOrderStatus[]> = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: ['refunded'],
  refunded: [],
};

function mapCategory(row: RawCategoryRow): AgriMartCategory {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    nameEn: String(row.name_en),
    nameKn: String(row.name_kn),
    nameHi: String(row.name_hi),
    descriptionEn: String(row.description_en ?? ''),
    sortOrder: Number(row.sort_order),
    isActive: Number(row.is_active) === 1,
    ...(row.product_count !== undefined ? { productCount: Number(row.product_count) } : {}),
  };
}

function mapProduct(row: RawProductRow): AgriMartProduct {
  return {
    id: Number(row.id),
    sku: String(row.sku),
    categoryId: Number(row.category_id),
    categorySlug: String(row.category_slug),
    categoryNameEn: String(row.category_name_en),
    categoryNameKn: String(row.category_name_kn),
    categoryNameHi: String(row.category_name_hi),
    nameEn: String(row.name_en),
    nameKn: String(row.name_kn),
    nameHi: String(row.name_hi),
    descriptionEn: String(row.description_en ?? ''),
    descriptionKn: String(row.description_kn ?? ''),
    descriptionHi: String(row.description_hi ?? ''),
    unitLabel: String(row.unit_label),
    originalPriceInr: Number(row.original_price_inr),
    salePriceInr: Number(row.sale_price_inr),
    maxRedeemablePoints:
      row.max_redeemable_points === null || row.max_redeemable_points === undefined
        ? null
        : Number(row.max_redeemable_points),
    stockQuantity: Number(row.stock_quantity),
    rating: row.rating === null || row.rating === undefined ? null : Number(row.rating),
    ratingCount: Number(row.rating_count ?? 0),
    imageUrl: String(row.image_url),
    isDemo: Number(row.is_demo) === 1,
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSettings(row: RawSettingsRow): AgriMartMarketplaceSettings {
  return {
    pointsPerUnit: Number(row.points_per_unit),
    discountInrPerUnit: Number(row.discount_inr_per_unit),
    minRedeemPoints: Number(row.min_redeem_points),
    maxDiscountPercent: Number(row.max_discount_percent),
    deliveryChargeInr: Number(row.delivery_charge_inr),
    freeDeliveryThresholdInr: Number(row.free_delivery_threshold_inr),
    codEnabled: Number(row.cod_enabled) === 1,
    updatedAt: String(row.updated_at),
  };
}

const PRODUCT_SELECT = `
  SELECT
    p.*,
    c.slug AS category_slug,
    c.name_en AS category_name_en,
    c.name_kn AS category_name_kn,
    c.name_hi AS category_name_hi
  FROM agrimart_products p
  JOIN agrimart_categories c ON c.id = p.category_id
`;

const SEED_CATEGORIES: Array<{
  slug: string;
  nameEn: string;
  nameKn: string;
  nameHi: string;
  descriptionEn: string;
  sortOrder: number;
}> = [
  {
    slug: 'farming-tools',
    nameEn: 'Farming Tools',
    nameKn: 'ಕೃಷಿ ಉಪಕರಣಗಳು',
    nameHi: 'कृषि उपकरण',
    descriptionEn: 'Hand tools, sickles, hoes, and pruning shears for daily field work.',
    sortOrder: 1,
  },
  {
    slug: 'fertilizers',
    nameEn: 'Fertilizers',
    nameKn: 'ರಸಗೊಬ್ಬರಗಳು',
    nameHi: 'उर्वरक',
    descriptionEn: 'Balanced soil nutrients and bio-fertilizers for healthy crop growth.',
    sortOrder: 2,
  },
  {
    slug: 'organic-manure',
    nameEn: 'Organic Manure',
    nameKn: 'ಸಾವಯವ ಗೊಬ್ಬರ',
    nameHi: 'जैविक खाद',
    descriptionEn: 'Neem cake, vermicompost, and natural soil-enriching manure.',
    sortOrder: 3,
  },
  {
    slug: 'seeds',
    nameEn: 'Seeds',
    nameKn: 'ಬೀಜಗಳು',
    nameHi: 'बीज',
    descriptionEn: 'High-germination seasonal vegetable and field crop seed packs.',
    sortOrder: 4,
  },
  {
    slug: 'sprayers',
    nameEn: 'Sprayers',
    nameKn: 'ಸಿಂಪಡಣೆ ಯಂತ್ರಗಳು',
    nameHi: 'स्प्रेयर',
    descriptionEn: 'Manual and battery-operated knapsack sprayers for crop care.',
    sortOrder: 5,
  },
  {
    slug: 'irrigation-equipment',
    nameEn: 'Irrigation Equipment',
    nameKn: 'ನೀರಾವರಿ ಉಪಕರಣಗಳು',
    nameHi: 'सिंचाई उपकरण',
    descriptionEn: 'Water-saving drip lines, emitters, and micro-irrigation fittings.',
    sortOrder: 6,
  },
  {
    slug: 'safety-equipment',
    nameEn: 'Safety Equipment',
    nameKn: 'ಸುರಕ್ಷತಾ ಸಾಧನಗಳು',
    nameHi: 'सुरक्षा उपकरण',
    descriptionEn: 'Gloves, masks, and protective goggles for safe farm operations.',
    sortOrder: 7,
  },
  {
    slug: 'other-essentials',
    nameEn: 'Other Farming Essentials',
    nameKn: 'ಇತರೆ ಕೃಷಿ ಅಗತ್ಯಗಳು',
    nameHi: 'अन्य कृषि आवश्यक वस्तुएं',
    descriptionEn: 'Harvest tarpaulins, storage sacks, and field accessories.',
    sortOrder: 8,
  },
];

const SEED_PRODUCTS: Array<{
  sku: string;
  categorySlug: string;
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
  rating: number;
  ratingCount: number;
  imageUrl: string;
}> = [
  {
    sku: 'DEMO-SPRAY-16L',
    categorySlug: 'sprayers',
    nameEn: 'Hand Sprayer (16L Knapsack)',
    nameKn: 'ಕೈ ಸಿಂಪಡಣೆ ಯಂತ್ರ (16 ಲೀ)',
    nameHi: 'हैंड स्प्रेयर (16 लीटर)',
    descriptionEn:
      'Durable 16-litre manual knapsack sprayer with brass nozzle and padded shoulder straps.',
    descriptionKn:
      'ಹಿತ್ತಾಳೆ ನಾಜಲ್ ಮತ್ತು ಆರಾಮದಾಯಕ ಬೆಲ್ಟ್ ಹೊಂದಿರುವ 16 ಲೀಟರ್ ಬಾಳಿಕೆ ಬರುವ ಕೈ ಸಿಂಪಡಣೆ ಯಂತ್ರ.',
    descriptionHi:
      'पीतल नोजल और आरामदायक स्ट्रैप के साथ टिकाऊ 16-लीटर मैनुअल नैपसैक स्प्रेयर।',
    unitLabel: '16 L unit',
    originalPriceInr: 950,
    salePriceInr: 800,
    maxRedeemablePoints: 2000,
    stockQuantity: 28,
    rating: 4.7,
    ratingCount: 34,
    imageUrl: '/assets/agrimart/hand-sprayer.svg',
  },
  {
    sku: 'DEMO-FERT-ORG5',
    categorySlug: 'fertilizers',
    nameEn: 'Organic Bio Fertilizer (5 kg)',
    nameKn: 'ಸಾವಯವ ಜೈವಿಕ ಗೊಬ್ಬರ (5 ಕೆಜಿ)',
    nameHi: 'जैविक बायो उर्वरक (5 किग्रा)',
    descriptionEn:
      'Microbial-enriched NPK bio-fertilizer suitable for vegetables, pulses, and millet crops.',
    descriptionKn:
      'ತರಕಾರಿ, ದ್ವಿದಳ ಧಾನ್ಯ ಮತ್ತು ಸಿರಿಧಾನ್ಯ ಬೆಳೆಗಳಿಗೆ ಸೂಕ್ತವಾದ ಸೂಕ್ಷ್ಮಜೀವಿ ಸಮೃದ್ಧ ಜೈವಿಕ ಗೊಬ್ಬರ.',
    descriptionHi:
      'सब्जियों, दालों और अनाज की फसलों के लिए उपयुक्त सूक्ष्मजीव-समृद्ध जैविक उर्वरक।',
    unitLabel: '5 kg pack',
    originalPriceInr: 580,
    salePriceInr: 500,
    maxRedeemablePoints: 1500,
    stockQuantity: 45,
    rating: 4.8,
    ratingCount: 52,
    imageUrl: '/assets/agrimart/organic-fertilizer.svg',
  },
  {
    sku: 'DEMO-SEED-KIT1',
    categorySlug: 'seeds',
    nameEn: 'Seasonal Vegetable Seed Kit',
    nameKn: 'ಋತುಮಾನದ ತರಕಾರಿ ಬೀಜಗಳ ಕಿಟ್',
    nameHi: 'मौसमी सब्जी बीज किट',
    descriptionEn:
      '6-pack seed kit containing Tomato, Onion, Okra, Brinjal, Chilli, and Coriander varieties.',
    descriptionKn:
      'ಟೊಮೇಟೊ, ಈರುಳ್ಳಿ, ಬೆಂಡೆಕಾಯಿ, ಬದನೆಕಾಯಿ, ಮೆಣಸಿನಕಾಯಿ ಮತ್ತು ಕೊತ್ತಂಬರಿ ಬೀಜಗಳ 6 ಪ್ಯಾಕ್ ಕಿಟ್.',
    descriptionHi:
      'टमाटर, प्याज, भिंडी, बैंगन, मिर्च और धनिया की 6 किस्मों का उच्च अंकुरण बीज किट।',
    unitLabel: '6-pack kit',
    originalPriceInr: 360,
    salePriceInr: 300,
    maxRedeemablePoints: 1000,
    stockQuantity: 60,
    rating: 4.6,
    ratingCount: 41,
    imageUrl: '/assets/agrimart/seed-kit.svg',
  },
  {
    sku: 'DEMO-TOOL-KIT5',
    categorySlug: 'farming-tools',
    nameEn: '5-Piece Farming Tool Kit',
    nameKn: '5-ಭಾಗಗಳ ಕೃಷಿ ಉಪಕರಣ ಕಿಟ್',
    nameHi: '5-पीस कृषि उपकरण किट',
    descriptionEn:
      'Forged carbon-steel trowel, hand cultivator, weeder, sickle, and carry case.',
    descriptionKn:
      'ಗಟ್ಟಿಮುಟ್ಟಾದ ಕಾರ್ಬನ್-ಸ್ಟೀಲ್ ಗುದ್ದಲಿ, ಕಳೆ ತೆಗೆಯುವ ಸಾಧನ, ಕುಡುಗೋಲು ಮತ್ತು ಕ್ಯಾರಿ ಬ್ಯಾಗ್.',
    descriptionHi:
      'मजबूत कार्बन-स्टील खुरपी, हैंड कल्टीवेटर, वीडर, दरांती और कैरी बॉक्स।',
    unitLabel: '5-piece set',
    originalPriceInr: 1200,
    salePriceInr: 1000,
    maxRedeemablePoints: 5000,
    stockQuantity: 18,
    rating: 4.9,
    ratingCount: 29,
    imageUrl: '/assets/agrimart/tool-kit.svg',
  },
  {
    sku: 'DEMO-MANURE-NEEM25',
    categorySlug: 'organic-manure',
    nameEn: 'Neem Cake Organic Manure (25 kg)',
    nameKn: 'ಬೇವಿನ ಹಿಂಡಿ ಸಾವಯವ ಗೊಬ್ಬರ (25 ಕೆಜಿ)',
    nameHi: 'नीम खली जैविक खाद (25 किग्रा)',
    descriptionEn:
      'Cold-pressed neem cake manure that enriches soil humus and helps protect roots naturally.',
    descriptionKn:
      'ಮಣ್ಣಿನ ಫಲವತ್ತತೆ ಹೆಚ್ಚಿಸುವ ಮತ್ತು ಬೇರುಗಳನ್ನು ನೈಸರ್ಗಿಕವಾಗಿ ರಕ್ಷಿಸುವ ಬೇವಿನ ಹಿಂಡಿ ಗೊಬ್ಬರ.',
    descriptionHi:
      'मिट्टी की उर्वरता बढ़ाने और जड़ों को प्राकृतिक सुरक्षा देने वाली शुद्ध नीम खली खाद।',
    unitLabel: '25 kg bag',
    originalPriceInr: 750,
    salePriceInr: 650,
    maxRedeemablePoints: 2500,
    stockQuantity: 34,
    rating: 4.7,
    ratingCount: 23,
    imageUrl: '/assets/agrimart/neem-manure.svg',
  },
  {
    sku: 'DEMO-IRRIG-DRIP',
    categorySlug: 'irrigation-equipment',
    nameEn: 'Drip Irrigation Kit (0.5 Acre)',
    nameKn: 'ಹನಿ ನೀರಾವರಿ ಕಿಟ್ (0.5 ಎಕರೆ)',
    nameHi: 'ड्रिप सिंचाई किट (0.5 एकड़)',
    descriptionEn:
      'Complete 16mm lateral pipe roll, inline drippers, screen filter, and joiner fittings.',
    descriptionKn:
      '16 ಎಂಎಂ ಪೈಪ್ ರೋಲ್, ಡ್ರಿಪ್ಪರ್‌ಗಳು, ಸ್ಕ್ರೀನ್ ಫಿಲ್ಟರ್ ಮತ್ತು ಜಾಯಿಂಟ್ ಫಿಟ್ಟಿಂಗ್‌ಗಳ ಸಂಪೂರ್ಣ ಕಿಟ್.',
    descriptionHi:
      '16 मिमी लेटरल पाइप, इनलाइन ड्रिपर, स्क्रीन फिल्टर और कनेक्टर फिटिंग का पूरा सेट।',
    unitLabel: '0.5 acre kit',
    originalPriceInr: 2800,
    salePriceInr: 2400,
    maxRedeemablePoints: 12000,
    stockQuantity: 12,
    rating: 4.8,
    ratingCount: 19,
    imageUrl: '/assets/agrimart/drip-irrigation.svg',
  },
  {
    sku: 'DEMO-SAFE-KIT1',
    categorySlug: 'safety-equipment',
    nameEn: 'Crop Spray Safety Gear Kit',
    nameKn: 'ಬೆಳೆ ಸಿಂಪಡಣೆ ಸುರಕ್ಷತಾ ಕಿಟ್',
    nameHi: 'फसल छिड़काव सुरक्षा किट',
    descriptionEn:
      'Chemical-resistant rubber gloves, protective goggles, and reusable dual-filter mask.',
    descriptionKn:
      'ರಾಸಾಯನಿಕ ನಿರೋಧಕ ರಬ್ಬರ್ ಕೈಗವಸುಗಳು, ಸುರಕ್ಷತಾ ಕನ್ನಡಕ ಮತ್ತು ಮರುಬಳಕೆ ಮಾಡಬಹುದಾದ ಮಾಸ್ಕ್.',
    descriptionHi:
      'रासायनिक प्रतिरोधी दस्ताने, सुरक्षा चश्मा और पुन: उपयोग योग्य डबल-फिल्टर मास्क।',
    unitLabel: '3-item kit',
    originalPriceInr: 520,
    salePriceInr: 450,
    maxRedeemablePoints: 2000,
    stockQuantity: 40,
    rating: 4.5,
    ratingCount: 17,
    imageUrl: '/assets/agrimart/safety-kit.svg',
  },
  {
    sku: 'DEMO-ESS-TARP',
    categorySlug: 'other-essentials',
    nameEn: 'Crop Drying Tarpaulin (12x18 ft)',
    nameKn: 'ಬೆಳೆ ಒಣಗಿಸುವ ಟಾರ್ಪಾಲಿನ್ ಶೀಟ್ (12x18 ಅಡಿ)',
    nameHi: 'फसल सुखाने की तिरपाल शीट (12x18 फीट)',
    descriptionEn:
      'UV-stabilized waterproof woven sheet with reinforced eyelets for grain drying and storage.',
    descriptionKn:
      'ಧಾನ್ಯ ಒಣಗಿಸಲು ಮತ್ತು ಮಳೆಯಿಂದ ರಕ್ಷಿಸಲು ಯುವಿ-ರಕ್ಷಿತ ಜಲನಿರೋಧಕ ಟಾರ್ಪಾಲಿನ್ ಶೀಟ್.',
    descriptionHi:
      'अनाज सुखाने और भंडारण सुरक्षा के लिए यूवी-सुरक्षित वाटरप्रूफ तिरपाल शीट।',
    unitLabel: '12x18 ft sheet',
    originalPriceInr: 1100,
    salePriceInr: 900,
    maxRedeemablePoints: 4500,
    stockQuantity: 22,
    rating: 4.6,
    ratingCount: 28,
    imageUrl: '/assets/agrimart/tarpaulin-sheet.svg',
  },
  {
    sku: 'DEMO-SPRAY-BATT',
    categorySlug: 'sprayers',
    nameEn: '12V Battery Knapsack Sprayer',
    nameKn: '12V ಬ್ಯಾಟರಿ ಸಿಂಪಡಣೆ ಯಂತ್ರ',
    nameHi: '12V बैटरी नैपसैक स्प्रेयर',
    descriptionEn:
      'Rechargeable 12V-8Ah battery sprayer with single/double lance nozzles and charger.',
    descriptionKn:
      'ರೀಚಾರ್ಜ್ ಮಾಡಬಹುದಾದ 12V ಬ್ಯಾಟರಿ, ಚಾರ್ಜರ್ ಮತ್ತು ಡಬಲ್ ನಾಜಲ್ ಹೊಂದಿರುವ ಸಿಂಪಡಣೆ ಯಂತ್ರ.',
    descriptionHi:
      'चार्जर और डबल नोजल के साथ रिचार्जेबल 12V-8Ah बैटरी संचालित स्प्रेयर।',
    unitLabel: '16 L battery unit',
    originalPriceInr: 3300,
    salePriceInr: 2850,
    maxRedeemablePoints: 14000,
    stockQuantity: 10,
    rating: 4.8,
    ratingCount: 21,
    imageUrl: '/assets/agrimart/battery-sprayer.svg',
  },
  {
    sku: 'DEMO-TOOL-PRUNE',
    categorySlug: 'farming-tools',
    nameEn: 'Carbon-Steel Pruning Shears',
    nameKn: 'ಕಾರ್ಬನ್-ಸ್ಟೀಲ್ ಕತ್ತರಿ (ಪ್ರೂನಿಂಗ್)',
    nameHi: 'कार्बन-स्टील प्रूनिंग कटर',
    descriptionEn:
      'Sharp bypass secateurs with safety lock and non-slip grip for orchards and vegetable vines.',
    descriptionKn:
      'ತೋಟಗಾರಿಕೆ ಮತ್ತು ಬಳ್ಳಿ ಬೆಳೆಗಳ ಕತ್ತರಿಸಲು ಸುರಕ್ಷತಾ ಲಾಕ್ ಹೊಂದಿರುವ ಹರಿತವಾದ ಪ್ರೂನಿಂಗ್ ಕತ್ತರಿ.',
    descriptionHi:
      'बागवानी और सब्जियों की छंटाई के लिए सेफ्टी लॉक और नॉन-स्लिप ग्रिप वाला तेज कटर।',
    unitLabel: '1 tool',
    originalPriceInr: 450,
    salePriceInr: 380,
    maxRedeemablePoints: 1500,
    stockQuantity: 50,
    rating: 4.7,
    ratingCount: 31,
    imageUrl: '/assets/agrimart/pruning-shears.svg',
  },
];

export function seedInitialAgriMartCatalog(db: DatabaseSync): void {
  const upsertCategory = db.prepare(`
    INSERT INTO agrimart_categories (slug, name_en, name_kn, name_hi, description_en, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(slug) DO NOTHING
  `);

  for (const cat of SEED_CATEGORIES) {
    upsertCategory.run(cat.slug, cat.nameEn, cat.nameKn, cat.nameHi, cat.descriptionEn, cat.sortOrder);
  }

  const productCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM agrimart_products')
    .get() as { cnt: number };

  // Seed starter demo catalog only once when empty so admin edits/deletions persist
  if (Number(productCountRow.cnt) > 0) {
    return;
  }

  const catRows = db
    .prepare('SELECT id, slug FROM agrimart_categories')
    .all() as Array<{ id: number; slug: string }>;
  const categoryIdBySlug = new Map(catRows.map((c) => [c.slug, Number(c.id)]));

  const insertProduct = db.prepare(`
    INSERT INTO agrimart_products (
      sku, category_id, name_en, name_kn, name_hi,
      description_en, description_kn, description_hi,
      unit_label, original_price_inr, sale_price_inr, max_redeemable_points,
      stock_quantity, rating, rating_count, image_url, is_demo, is_active
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    ON CONFLICT(sku) DO NOTHING
  `);

  for (const prod of SEED_PRODUCTS) {
    const categoryId = categoryIdBySlug.get(prod.categorySlug);
    if (!categoryId) continue;
    insertProduct.run(
      prod.sku,
      categoryId,
      prod.nameEn,
      prod.nameKn,
      prod.nameHi,
      prod.descriptionEn,
      prod.descriptionKn,
      prod.descriptionHi,
      prod.unitLabel,
      prod.originalPriceInr,
      prod.salePriceInr,
      prod.maxRedeemablePoints,
      prod.stockQuantity,
      prod.rating,
      prod.ratingCount,
      prod.imageUrl
    );
  }
}

export function getMarketplaceSettings(db: DatabaseSync): AgriMartMarketplaceSettings {
  const row = db
    .prepare('SELECT * FROM agrimart_marketplace_settings WHERE id = 1')
    .get() as unknown as RawSettingsRow | undefined;

  if (!row) {
    db.prepare(
      `INSERT OR IGNORE INTO agrimart_marketplace_settings (id) VALUES (1)`
    ).run();
    const fresh = db
      .prepare('SELECT * FROM agrimart_marketplace_settings WHERE id = 1')
      .get() as unknown as RawSettingsRow;
    return mapSettings(fresh);
  }
  return mapSettings(row);
}

export function getAgriMartAdminStatus(
  db: DatabaseSync,
  userIsAdmin: boolean
): AgriMartAdminStatus {
  const envPasscodeConfigured = Boolean(process.env.AGRIMART_ADMIN_PASSCODE?.trim());
  const row = db
    .prepare('SELECT admin_passcode_hash FROM agrimart_marketplace_settings WHERE id = 1')
    .get() as { admin_passcode_hash: string | null } | undefined;
  const dbHashConfigured = Boolean(row?.admin_passcode_hash);
  const hasAdminUsers = Boolean(
    db.prepare('SELECT id FROM users WHERE is_admin = 1 LIMIT 1').get()
  );
  return {
    isAdmin: userIsAdmin,
    adminConfigured: envPasscodeConfigured || dbHashConfigured || hasAdminUsers,
    envPasscodeConfigured,
  };
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function claimOrVerifyAdminAccess(
  db: DatabaseSync,
  userId: number,
  passcode: string
): { granted: boolean; mode: 'env' | 'first_claim' | 'stored_hash' } {
  const cleaned = passcode.trim();
  if (cleaned.length < 6) {
    throw new Error('Admin passcode must be at least 6 characters.');
  }

  const envPasscode = process.env.AGRIMART_ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    if (!timingSafeStringMatch(cleaned, envPasscode)) {
      throw new Error('Invalid administrator passcode.');
    }
    db.prepare("UPDATE users SET is_admin = 1, updated_at = datetime('now') WHERE id = ?").run(
      userId
    );
    recordAuditLog(db, {
      actorUserId: userId,
      actorRole: 'admin',
      action: 'admin_verified_env',
      entityType: 'user',
      entityId: userId,
    });
    return { granted: true, mode: 'env' };
  }

  const row = db
    .prepare('SELECT admin_passcode_hash FROM agrimart_marketplace_settings WHERE id = 1')
    .get() as { admin_passcode_hash: string | null } | undefined;

  if (!row?.admin_passcode_hash) {
    const hashed = hashPassword(cleaned);
    const updateRes = db
      .prepare(
        `
        UPDATE agrimart_marketplace_settings
        SET admin_passcode_hash = ?, updated_at = datetime('now')
        WHERE id = 1 AND admin_passcode_hash IS NULL
      `
      )
      .run(hashed);

    if (updateRes.changes === 1) {
      db.prepare("UPDATE users SET is_admin = 1, updated_at = datetime('now') WHERE id = ?").run(
        userId
      );
      recordAuditLog(db, {
        actorUserId: userId,
        actorRole: 'admin',
        action: 'admin_first_claim',
        entityType: 'user',
        entityId: userId,
      });
      return { granted: true, mode: 'first_claim' };
    }
  }

  const latest = db
    .prepare('SELECT admin_passcode_hash FROM agrimart_marketplace_settings WHERE id = 1')
    .get() as { admin_passcode_hash: string | null } | undefined;

  if (!latest?.admin_passcode_hash || !verifyPassword(cleaned, latest.admin_passcode_hash)) {
    throw new Error('Invalid administrator passcode.');
  }

  db.prepare("UPDATE users SET is_admin = 1, updated_at = datetime('now') WHERE id = ?").run(userId);
  recordAuditLog(db, {
    actorUserId: userId,
    actorRole: 'admin',
    action: 'admin_verified_stored',
    entityType: 'user',
    entityId: userId,
  });
  return { granted: true, mode: 'stored_hash' };
}

export function listCategories(
  db: DatabaseSync,
  options: { includeInactive?: boolean } = {}
): AgriMartCategory[] {
  const whereClause = options.includeInactive ? '' : 'WHERE c.is_active = 1';
  const rows = db
    .prepare(
      `
      SELECT
        c.*,
        COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
      FROM agrimart_categories c
      LEFT JOIN agrimart_products p ON p.category_id = c.id
      ${whereClause}
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.id ASC
    `
    )
    .all() as unknown as RawCategoryRow[];

  return rows.map(mapCategory);
}

export function listProducts(
  db: DatabaseSync,
  filters: {
    categorySlug?: string;
    query?: string;
    includeInactive?: boolean;
    inStockOnly?: boolean;
  } = {}
): AgriMartProduct[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!filters.includeInactive) {
    conditions.push('p.is_active = 1');
    conditions.push('c.is_active = 1');
  }
  if (filters.inStockOnly) {
    conditions.push('p.stock_quantity > 0');
  }
  if (filters.categorySlug && filters.categorySlug.trim() && filters.categorySlug !== 'all') {
    conditions.push('c.slug = ?');
    params.push(filters.categorySlug.trim());
  }
  if (filters.query && filters.query.trim()) {
    const like = `%${filters.query.trim().toLowerCase()}%`;
    conditions.push(`(
      LOWER(p.name_en) LIKE ? OR
      LOWER(p.name_kn) LIKE ? OR
      LOWER(p.name_hi) LIKE ? OR
      LOWER(p.description_en) LIKE ? OR
      LOWER(c.name_en) LIKE ? OR
      LOWER(c.name_kn) LIKE ? OR
      LOWER(c.name_hi) LIKE ?
    )`);
    params.push(like, like, like, like, like, like, like);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `
      ${PRODUCT_SELECT}
      ${whereSql}
      ORDER BY c.sort_order ASC, p.id ASC
    `
    )
    .all(...params) as unknown as RawProductRow[];

  return rows.map(mapProduct);
}

export function getProductById(
  db: DatabaseSync,
  productId: number,
  options: { includeInactive?: boolean } = {}
): AgriMartProduct | null {
  const row = db
    .prepare(
      `
      ${PRODUCT_SELECT}
      WHERE p.id = ?
      ${options.includeInactive ? '' : 'AND p.is_active = 1'}
      LIMIT 1
    `
    )
    .get(productId) as unknown as RawProductRow | undefined;

  return row ? mapProduct(row) : null;
}

export function getAgriMartWalletSummary(
  db: DatabaseSync,
  userId: number
): AgriMartWalletSummary {
  const balance = getFarmerRewardBalanceBreakdown(db, userId);
  const settings = getMarketplaceSettings(db);
  const transactions = listUnifiedRewardTransactions(db, userId, 50);

  return {
    availablePoints: balance.availablePoints,
    equivalentDiscountInr: calculateEquivalentDiscountInr(balance.availablePoints, settings),
    totalEarnedPoints: balance.earnedPoints,
    totalRedeemedPoints: balance.redeemedPoints,
    totalRefundedPoints: balance.refundedPoints,
    settings,
    transactions,
  };
}

export function getCartSummary(
  db: DatabaseSync,
  userId: number,
  requestedPoints = 0
): AgriMartCartSummary {
  const rows = db
    .prepare(
      `
      SELECT
        ci.id AS cart_item_id,
        ci.quantity AS cart_quantity,
        p.*,
        c.slug AS category_slug,
        c.name_en AS category_name_en,
        c.name_kn AS category_name_kn,
        c.name_hi AS category_name_hi
      FROM agrimart_cart_items ci
      JOIN agrimart_products p ON p.id = ci.product_id
      JOIN agrimart_categories c ON c.id = p.category_id
      WHERE ci.user_id = ? AND p.is_active = 1
      ORDER BY ci.id ASC
    `
    )
    .all(userId) as unknown as Array<
    RawProductRow & { cart_item_id: number; cart_quantity: number }
  >;

  const items: AgriMartCartItem[] = rows.map((row) => {
    const product = mapProduct(row);
    const quantity = Number(row.cart_quantity);
    return {
      id: Number(row.cart_item_id),
      productId: product.id,
      quantity,
      product,
      lineSubtotalInr: roundInr(product.salePriceInr * quantity),
    };
  });

  const subtotalInr = roundInr(items.reduce((acc, item) => acc + item.lineSubtotalInr, 0));
  const totalQuantity = items.reduce((acc, item) => acc + item.quantity, 0);

  // Sum product-specific max redeemable caps if all items specify a cap; otherwise unrestricted by item cap
  let productMaxPointsSum: number | null = null;
  if (items.length > 0 && items.every((i) => i.product.maxRedeemablePoints !== null)) {
    productMaxPointsSum = items.reduce(
      (acc, i) => acc + (i.product.maxRedeemablePoints ?? 0) * i.quantity,
      0
    );
  }

  const settings = getMarketplaceSettings(db);
  const balance = getFarmerRewardBalanceBreakdown(db, userId);

  const quote = computeAgriMartCheckoutQuote({
    subtotalInr,
    availablePoints: balance.availablePoints,
    requestedPoints,
    productMaxPointsSum,
    settings,
  });

  return {
    items,
    itemCount: items.length,
    totalQuantity,
    quote,
  };
}

export function addToCart(
  db: DatabaseSync,
  userId: number,
  productId: number,
  quantity: number
): AgriMartCartSummary {
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
    throw new Error('Quantity must be a whole number between 1 and 50.');
  }

  const product = getProductById(db, productId);
  if (!product) {
    throw new Error('Selected product is not available.');
  }
  if (product.stockQuantity <= 0) {
    throw new Error(`${product.nameEn} is currently out of stock.`);
  }

  const existing = db
    .prepare('SELECT id, quantity FROM agrimart_cart_items WHERE user_id = ? AND product_id = ?')
    .get(userId, productId) as { id: number; quantity: number } | undefined;

  const targetQty = (existing ? Number(existing.quantity) : 0) + quantity;
  if (targetQty > product.stockQuantity) {
    throw new Error(`Only ${product.stockQuantity} unit(s) available in stock for ${product.nameEn}.`);
  }

  if (existing) {
    db.prepare(
      "UPDATE agrimart_cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(targetQty, existing.id);
  } else {
    db.prepare(
      'INSERT INTO agrimart_cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)'
    ).run(userId, productId, targetQty);
  }

  return getCartSummary(db, userId);
}

export function updateCartItemQuantity(
  db: DatabaseSync,
  userId: number,
  cartItemId: number,
  quantity: number
): AgriMartCartSummary {
  const existing = db
    .prepare('SELECT id, product_id FROM agrimart_cart_items WHERE id = ? AND user_id = ?')
    .get(cartItemId, userId) as { id: number; product_id: number } | undefined;

  if (!existing) {
    throw new Error('Cart item not found.');
  }

  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new Error('Quantity must be a whole number between 0 and 50.');
  }

  if (quantity === 0) {
    db.prepare('DELETE FROM agrimart_cart_items WHERE id = ? AND user_id = ?').run(
      cartItemId,
      userId
    );
    return getCartSummary(db, userId);
  }

  const product = getProductById(db, Number(existing.product_id));
  if (!product) {
    throw new Error('This product is no longer available.');
  }
  if (quantity > product.stockQuantity) {
    throw new Error(`Only ${product.stockQuantity} unit(s) available in stock.`);
  }

  db.prepare(
    "UPDATE agrimart_cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
  ).run(quantity, cartItemId, userId);

  return getCartSummary(db, userId);
}

export function removeCartItem(
  db: DatabaseSync,
  userId: number,
  cartItemId: number
): AgriMartCartSummary {
  db.prepare('DELETE FROM agrimart_cart_items WHERE id = ? AND user_id = ?').run(cartItemId, userId);
  return getCartSummary(db, userId);
}

function hydrateOrders(db: DatabaseSync, rows: RawOrderRow[]): AgriMartOrder[] {
  if (rows.length === 0) return [];
  const orderIds = rows.map((r) => Number(r.id));
  const placeholders = orderIds.map(() => '?').join(', ');

  const itemRows = db
    .prepare(
      `
      SELECT *
      FROM agrimart_order_items
      WHERE order_id IN (${placeholders})
      ORDER BY id ASC
    `
    )
    .all(...orderIds) as unknown as RawOrderItemRow[];

  const itemsByOrder = new Map<number, AgriMartOrderItem[]>();
  for (const row of itemRows) {
    const orderId = Number(row.order_id);
    const list = itemsByOrder.get(orderId) ?? [];
    list.push({
      id: Number(row.id),
      orderId,
      productId: Number(row.product_id),
      productNameEn: String(row.product_name_en),
      productNameKn: String(row.product_name_kn),
      productNameHi: String(row.product_name_hi),
      unitLabel: String(row.unit_label),
      unitPriceInr: Number(row.unit_price_inr),
      quantity: Number(row.quantity),
      lineTotalInr: Number(row.line_total_inr),
      imageUrl: String(row.image_url),
    });
    itemsByOrder.set(orderId, list);
  }

  return rows.map((row) => ({
    id: Number(row.id),
    orderNumber: String(row.order_number),
    userId: Number(row.user_id),
    farmerName: String(row.farmer_name),
    subtotalInr: Number(row.subtotal_inr),
    deliveryChargesInr: Number(row.delivery_charges_inr),
    pointsRedeemed: Number(row.points_redeemed),
    rewardDiscountInr: Number(row.reward_discount_inr),
    finalPayableInr: Number(row.final_payable_inr),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    recipientName: String(row.recipient_name),
    recipientPhone: String(row.recipient_phone),
    deliveryAddress: String(row.delivery_address),
    villageOrCity: String(row.village_or_city ?? ''),
    district: String(row.district ?? ''),
    pincode: String(row.pincode ?? ''),
    notes: String(row.notes ?? ''),
    cancelledReason: row.cancelled_reason ? String(row.cancelled_reason) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    items: itemsByOrder.get(Number(row.id)) ?? [],
  }));
}

export function getOrderById(db: DatabaseSync, orderId: number): AgriMartOrder | null {
  const row = db
    .prepare(
      `
      SELECT o.*, u.full_name AS farmer_name
      FROM agrimart_orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.id = ?
      LIMIT 1
    `
    )
    .get(orderId) as unknown as RawOrderRow | undefined;

  if (!row) return null;
  return hydrateOrders(db, [row])[0] ?? null;
}

export function listOrdersForUser(db: DatabaseSync, userId: number): AgriMartOrder[] {
  const rows = db
    .prepare(
      `
      SELECT o.*, u.full_name AS farmer_name
      FROM agrimart_orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.user_id = ?
      ORDER BY o.created_at DESC, o.id DESC
    `
    )
    .all(userId) as unknown as RawOrderRow[];

  return hydrateOrders(db, rows);
}

export function adminListAllOrders(db: DatabaseSync): AgriMartOrder[] {
  const rows = db
    .prepare(
      `
      SELECT o.*, u.full_name AS farmer_name
      FROM agrimart_orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC, o.id DESC
    `
    )
    .all() as unknown as RawOrderRow[];

  return hydrateOrders(db, rows);
}

export function placeAgriMartOrder(
  db: DatabaseSync,
  input: {
    userId: number;
    requestedPoints: number;
    paymentMethod: AgriMartPaymentMethod;
    recipientName: string;
    recipientPhone: string;
    deliveryAddress: string;
    villageOrCity?: string;
    district?: string;
    pincode?: string;
    notes?: string;
    idempotencyKey?: string;
  }
): AgriMartOrder {
  const recipientName = input.recipientName.trim();
  const recipientPhone = input.recipientPhone.trim();
  const deliveryAddress = input.deliveryAddress.trim();
  const villageOrCity = (input.villageOrCity ?? '').trim();
  const district = (input.district ?? '').trim();
  const pincode = (input.pincode ?? '').trim();
  const notes = (input.notes ?? '').trim();
  const idempotencyKey = input.idempotencyKey?.trim() || null;

  if (!recipientName) throw new Error('Recipient name is required for delivery.');
  if (!recipientPhone || recipientPhone.length < 7) {
    throw new Error('A valid phone number is required for delivery.');
  }
  if (!deliveryAddress || deliveryAddress.length < 5) {
    throw new Error('Please enter a complete delivery address.');
  }

  // Idempotent replay check before mutating
  if (idempotencyKey) {
    const existing = db
      .prepare('SELECT id, user_id FROM agrimart_orders WHERE idempotency_key = ? LIMIT 1')
      .get(idempotencyKey) as { id: number; user_id: number } | undefined;
    if (existing) {
      if (Number(existing.user_id) !== input.userId) {
        throw new Error('Duplicate order key belongs to another account.');
      }
      return getOrderById(db, Number(existing.id))!;
    }
  }

  db.exec('BEGIN IMMEDIATE');
  let createdOrderId = 0;

  try {
    const settings = getMarketplaceSettings(db);

    const cartRows = db
      .prepare(
        `
        SELECT
          ci.quantity AS cart_quantity,
          p.*,
          c.slug AS category_slug,
          c.name_en AS category_name_en,
          c.name_kn AS category_name_kn,
          c.name_hi AS category_name_hi
        FROM agrimart_cart_items ci
        JOIN agrimart_products p ON p.id = ci.product_id
        JOIN agrimart_categories c ON c.id = p.category_id
        WHERE ci.user_id = ?
        ORDER BY ci.id ASC
      `
      )
      .all(input.userId) as unknown as Array<RawProductRow & { cart_quantity: number }>;

    if (cartRows.length === 0) {
      throw new Error('Your AgriMart cart is empty.');
    }

    let subtotalInr = 0;
    let allItemsHaveMaxCap = true;
    let productMaxPointsSum = 0;

    const lineItems: Array<{
      product: AgriMartProduct;
      quantity: number;
      lineTotalInr: number;
    }> = [];

    for (const row of cartRows) {
      const product = mapProduct(row);
      const qty = Number(row.cart_quantity);

      if (!product.isActive) {
        throw new Error(`${product.nameEn} is no longer available.`);
      }
      if (product.stockQuantity < qty) {
        throw new Error(
          product.stockQuantity === 0
            ? `${product.nameEn} is out of stock.`
            : `Only ${product.stockQuantity} unit(s) available for ${product.nameEn}.`
        );
      }

      if (product.maxRedeemablePoints === null) {
        allItemsHaveMaxCap = false;
      } else {
        productMaxPointsSum += product.maxRedeemablePoints * qty;
      }

      const lineTotalInr = roundInr(product.salePriceInr * qty);
      subtotalInr = roundInr(subtotalInr + lineTotalInr);
      lineItems.push({ product, quantity: qty, lineTotalInr });
    }

    const balance = getFarmerRewardBalanceBreakdown(db, input.userId);
    const quote = computeAgriMartCheckoutQuote({
      subtotalInr,
      availablePoints: balance.availablePoints,
      requestedPoints: input.requestedPoints,
      productMaxPointsSum: allItemsHaveMaxCap ? productMaxPointsSum : null,
      settings,
    });

    if (quote.validationError) {
      throw new Error(quote.validationError);
    }

    if (quote.finalPayableInr > 0) {
      if (input.paymentMethod !== 'cod') {
        throw new Error('Only Cash on Delivery is supported for remaining cash payable.');
      }
      if (!settings.codEnabled) {
        throw new Error('Cash on Delivery is currently disabled by administrator settings.');
      }
    }

    const paymentMethod: AgriMartPaymentMethod =
      quote.finalPayableInr === 0 ? 'points_only' : 'cod';
    // Never mark a COD order paid at checkout; only points_only with 0 cash remaining is settled
    const paymentStatus: AgriMartPaymentStatus =
      quote.finalPayableInr === 0 ? 'paid' : 'pending';
    const orderStatus: AgriMartOrderStatus = 'confirmed';

    const tempOrderNumber = `CC-MART-TMP-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const orderInsert = db
      .prepare(
        `
        INSERT INTO agrimart_orders (
          order_number, idempotency_key, user_id,
          subtotal_inr, delivery_charges_inr, points_redeemed,
          reward_discount_inr, final_payable_inr,
          payment_method, payment_status, order_status,
          recipient_name, recipient_phone, delivery_address,
          village_or_city, district, pincode, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        tempOrderNumber,
        idempotencyKey,
        input.userId,
        quote.subtotalInr,
        quote.deliveryChargesInr,
        quote.appliedPoints,
        quote.rewardDiscountInr,
        quote.finalPayableInr,
        paymentMethod,
        paymentStatus,
        orderStatus,
        recipientName,
        recipientPhone,
        deliveryAddress,
        villageOrCity,
        district,
        pincode,
        notes
      );

    createdOrderId = Number(orderInsert.lastInsertRowid);
    const dateDigits = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const orderNumber = `CC-MART-${dateDigits}-${String(createdOrderId).padStart(4, '0')}`;
    db.prepare('UPDATE agrimart_orders SET order_number = ? WHERE id = ?').run(
      orderNumber,
      createdOrderId
    );

    const insertItem = db.prepare(`
      INSERT INTO agrimart_order_items (
        order_id, product_id, product_name_en, product_name_kn, product_name_hi,
        unit_label, unit_price_inr, quantity, line_total_inr, image_url
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const decrementStock = db.prepare(`
      UPDATE agrimart_products
      SET stock_quantity = stock_quantity - ?, updated_at = datetime('now')
      WHERE id = ? AND stock_quantity >= ?
    `);

    for (const item of lineItems) {
      const stockRes = decrementStock.run(item.quantity, item.product.id, item.quantity);
      if (stockRes.changes !== 1) {
        throw new Error(`Insufficient stock for ${item.product.nameEn}.`);
      }
      insertItem.run(
        createdOrderId,
        item.product.id,
        item.product.nameEn,
        item.product.nameKn,
        item.product.nameHi,
        item.product.unitLabel,
        item.product.salePriceInr,
        item.quantity,
        item.lineTotalInr,
        item.product.imageUrl
      );
    }

    if (quote.appliedPoints > 0) {
      const refCode = `CC-RWD-${dateDigits}-${String(createdOrderId).padStart(4, '0')}-RED`;
      db.prepare(
        `
        INSERT INTO agrimart_reward_transactions (
          user_id, order_id, entry_type, points_delta, discount_inr,
          reference_code, idempotency_key, description
        )
        VALUES (?, ?, 'redeemed', ?, ?, ?, ?, ?)
      `
      ).run(
        input.userId,
        createdOrderId,
        -quote.appliedPoints,
        quote.rewardDiscountInr,
        refCode,
        `redeem:order:${createdOrderId}`,
        `Redeemed ${quote.appliedPoints} points (₹${quote.rewardDiscountInr.toFixed(2)} off) on AgriMart order ${orderNumber}`
      );
    }

    db.prepare('DELETE FROM agrimart_cart_items WHERE user_id = ?').run(input.userId);

    createNotification(db, {
      userId: input.userId,
      type: 'agrimart_order',
      title: `AgriMart Order ${orderNumber} Confirmed`,
      message:
        quote.appliedPoints > 0
          ? `Order placed using ${quote.appliedPoints} reward points (₹${quote.rewardDiscountInr.toFixed(2)} discount). Payable: ₹${quote.finalPayableInr.toFixed(2)}.`
          : `Order placed successfully. Payable: ₹${quote.finalPayableInr.toFixed(2)}.`,
      relatedEntityType: 'agrimart_order',
      relatedEntityId: createdOrderId,
    });

    recordAuditLog(db, {
      actorUserId: input.userId,
      actorRole: 'farmer',
      action: 'agrimart_order_created',
      entityType: 'agrimart_order',
      entityId: createdOrderId,
      details: {
        orderNumber,
        subtotalInr: quote.subtotalInr,
        deliveryChargesInr: quote.deliveryChargesInr,
        pointsRedeemed: quote.appliedPoints,
        rewardDiscountInr: quote.rewardDiscountInr,
        finalPayableInr: quote.finalPayableInr,
      },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getOrderById(db, createdOrderId)!;
}

function transitionOrderWithRefundHandling(
  db: DatabaseSync,
  input: {
    orderId: number;
    targetStatus: AgriMartOrderStatus;
    paymentStatus?: AgriMartPaymentStatus;
    reason?: string;
    actorUserId: number;
    actorRole: 'farmer' | 'admin';
  }
): AgriMartOrder {
  db.exec('BEGIN IMMEDIATE');
  try {
    const order = getOrderById(db, input.orderId);
    if (!order) {
      throw new Error('AgriMart order not found.');
    }

    if (input.actorRole === 'farmer' && order.userId !== input.actorUserId) {
      throw new Error('You are not authorized to manage this order.');
    }

    if (input.actorRole === 'farmer') {
      if (input.targetStatus !== 'cancelled') {
        throw new Error('Farmers can only cancel eligible pending or confirmed orders.');
      }
      if (!['pending', 'confirmed'].includes(order.orderStatus)) {
        throw new Error(
          `Order ${order.orderNumber} cannot be cancelled once it is ${order.orderStatus}.`
        );
      }
    }

    if (order.orderStatus === input.targetStatus) {
      if (input.paymentStatus && input.actorRole === 'admin') {
        db.prepare(
          "UPDATE agrimart_orders SET payment_status = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(input.paymentStatus, order.id);
      }
      db.exec('COMMIT');
      return getOrderById(db, order.id)!;
    }

    const allowed = ALLOWED_ORDER_TRANSITIONS[order.orderStatus] ?? [];
    if (!allowed.includes(input.targetStatus)) {
      throw new Error(
        `Cannot transition order ${order.orderNumber} from ${order.orderStatus} to ${input.targetStatus}.`
      );
    }

    const wasAlreadyRestored =
      order.orderStatus === 'cancelled' || order.orderStatus === 'refunded';
    const shouldRestoreStockAndPoints =
      !wasAlreadyRestored &&
      (input.targetStatus === 'cancelled' || input.targetStatus === 'refunded');

    if (shouldRestoreStockAndPoints) {
      const restoreStock = db.prepare(`
        UPDATE agrimart_products
        SET stock_quantity = stock_quantity + ?, updated_at = datetime('now')
        WHERE id = ?
      `);
      for (const item of order.items) {
        restoreStock.run(item.quantity, item.productId);
      }

      if (order.pointsRedeemed > 0) {
        const refundKey = `refund:order:${order.id}`;
        const existingRefund = db
          .prepare('SELECT id FROM agrimart_reward_transactions WHERE idempotency_key = ? LIMIT 1')
          .get(refundKey);

        if (!existingRefund) {
          const refCode = `CC-RWD-${String(order.id).padStart(4, '0')}-REF-${crypto
            .randomBytes(2)
            .toString('hex')
            .toUpperCase()}`;
          db.prepare(
            `
            INSERT INTO agrimart_reward_transactions (
              user_id, order_id, entry_type, points_delta, discount_inr,
              reference_code, idempotency_key, description
            )
            VALUES (?, ?, 'refunded', ?, ?, ?, ?, ?)
          `
          ).run(
            order.userId,
            order.id,
            order.pointsRedeemed,
            order.rewardDiscountInr,
            refCode,
            refundKey,
            `Restored ${order.pointsRedeemed} reward points for ${input.targetStatus} order ${order.orderNumber}`
          );
        }
      }
    }

    let nextPaymentStatus: AgriMartPaymentStatus =
      input.paymentStatus ?? order.paymentStatus;
    if (
      (input.targetStatus === 'cancelled' || input.targetStatus === 'refunded') &&
      order.paymentStatus === 'paid'
    ) {
      nextPaymentStatus = 'refunded';
    } else if (input.targetStatus === 'delivered' && !input.paymentStatus) {
      nextPaymentStatus = 'paid';
    }

    const cancelledAtSql =
      input.targetStatus === 'cancelled' || input.targetStatus === 'refunded'
        ? "COALESCE(cancelled_at, datetime('now'))"
        : 'cancelled_at';

    db.prepare(
      `
      UPDATE agrimart_orders
      SET
        order_status = ?,
        payment_status = ?,
        cancelled_reason = COALESCE(?, cancelled_reason),
        cancelled_at = ${cancelledAtSql},
        updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(
      input.targetStatus,
      nextPaymentStatus,
      input.reason ? input.reason.trim().slice(0, 300) : null,
      order.id
    );

    createNotification(db, {
      userId: order.userId,
      type: 'agrimart_order_update',
      title: `AgriMart Order ${order.orderNumber}: ${input.targetStatus.toUpperCase()}`,
      message:
        shouldRestoreStockAndPoints && order.pointsRedeemed > 0
          ? `Order ${order.orderNumber} is now ${input.targetStatus}. ${order.pointsRedeemed} reward points have been restored to your wallet.`
          : `Your AgriMart order ${order.orderNumber} status updated to ${input.targetStatus}.`,
      relatedEntityType: 'agrimart_order',
      relatedEntityId: order.id,
    });

    recordAuditLog(db, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: `agrimart_order_${input.targetStatus}`,
      entityType: 'agrimart_order',
      entityId: order.id,
      details: {
        fromStatus: order.orderStatus,
        toStatus: input.targetStatus,
        restoredPoints: shouldRestoreStockAndPoints ? order.pointsRedeemed : 0,
      },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getOrderById(db, input.orderId)!;
}

export function cancelOrderByFarmer(
  db: DatabaseSync,
  farmerUserId: number,
  orderId: number,
  reason?: string
): AgriMartOrder {
  return transitionOrderWithRefundHandling(db, {
    orderId,
    targetStatus: 'cancelled',
    reason: reason || 'Cancelled by farmer',
    actorUserId: farmerUserId,
    actorRole: 'farmer',
  });
}

export function adminUpdateOrderStatus(
  db: DatabaseSync,
  adminUserId: number,
  orderId: number,
  input: {
    orderStatus: AgriMartOrderStatus;
    paymentStatus?: AgriMartPaymentStatus;
    reason?: string;
  }
): AgriMartOrder {
  return transitionOrderWithRefundHandling(db, {
    orderId,
    targetStatus: input.orderStatus,
    paymentStatus: input.paymentStatus,
    reason: input.reason,
    actorUserId: adminUserId,
    actorRole: 'admin',
  });
}

// --- Admin Management Methods ---

export function adminCreateProduct(
  db: DatabaseSync,
  adminUserId: number,
  input: {
    categoryId: number;
    nameEn: string;
    nameKn?: string;
    nameHi?: string;
    descriptionEn?: string;
    descriptionKn?: string;
    descriptionHi?: string;
    unitLabel: string;
    originalPriceInr: number;
    salePriceInr: number;
    maxRedeemablePoints?: number | null;
    stockQuantity: number;
    imageUrl?: string;
    isDemo?: boolean;
  }
): AgriMartProduct {
  const nameEn = input.nameEn.trim();
  const unitLabel = input.unitLabel.trim() || '1 unit';
  if (!nameEn) throw new Error('Product name is required.');
  if (!Number.isFinite(input.originalPriceInr) || input.originalPriceInr <= 0) {
    throw new Error('Original price must be greater than zero.');
  }
  if (!Number.isFinite(input.salePriceInr) || input.salePriceInr <= 0) {
    throw new Error('Sale price must be greater than zero.');
  }
  if (input.salePriceInr > input.originalPriceInr) {
    throw new Error('Sale price cannot exceed original price.');
  }
  if (!Number.isInteger(input.stockQuantity) || input.stockQuantity < 0) {
    throw new Error('Stock quantity must be a whole number zero or greater.');
  }

  const cat = db
    .prepare('SELECT id FROM agrimart_categories WHERE id = ?')
    .get(input.categoryId);
  if (!cat) throw new Error('Selected category does not exist.');

  const sku = `AGRI-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const imageUrl =
    input.imageUrl &&
    (input.imageUrl.startsWith('/uploads/') || input.imageUrl.startsWith('/assets/agrimart/'))
      ? input.imageUrl
      : '/assets/agrimart/tool-kit.svg';

  const res = db
    .prepare(
      `
      INSERT INTO agrimart_products (
        sku, category_id, name_en, name_kn, name_hi,
        description_en, description_kn, description_hi,
        unit_label, original_price_inr, sale_price_inr, max_redeemable_points,
        stock_quantity, image_url, is_demo, is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `
    )
    .run(
      sku,
      input.categoryId,
      nameEn,
      (input.nameKn || nameEn).trim(),
      (input.nameHi || nameEn).trim(),
      (input.descriptionEn ?? '').trim(),
      (input.descriptionKn ?? input.descriptionEn ?? '').trim(),
      (input.descriptionHi ?? input.descriptionEn ?? '').trim(),
      unitLabel,
      roundInr(input.originalPriceInr),
      roundInr(input.salePriceInr),
      input.maxRedeemablePoints !== undefined &&
        input.maxRedeemablePoints !== null &&
        Number.isInteger(input.maxRedeemablePoints) &&
        input.maxRedeemablePoints >= 0
        ? input.maxRedeemablePoints
        : null,
      input.stockQuantity,
      imageUrl,
      input.isDemo ? 1 : 0
    );

  const productId = Number(res.lastInsertRowid);
  recordAuditLog(db, {
    actorUserId: adminUserId,
    actorRole: 'admin',
    action: 'agrimart_product_created',
    entityType: 'agrimart_product',
    entityId: productId,
    details: { nameEn, salePriceInr: input.salePriceInr, stockQuantity: input.stockQuantity },
  });

  return getProductById(db, productId, { includeInactive: true })!;
}

export function adminUpdateProduct(
  db: DatabaseSync,
  adminUserId: number,
  productId: number,
  input: {
    categoryId?: number;
    nameEn?: string;
    nameKn?: string;
    nameHi?: string;
    descriptionEn?: string;
    unitLabel?: string;
    originalPriceInr?: number;
    salePriceInr?: number;
    maxRedeemablePoints?: number | null;
    stockQuantity?: number;
    imageUrl?: string;
    isActive?: boolean;
  }
): AgriMartProduct {
  const existing = getProductById(db, productId, { includeInactive: true });
  if (!existing) throw new Error('Product not found.');

  const nextOriginal =
    input.originalPriceInr !== undefined ? roundInr(input.originalPriceInr) : existing.originalPriceInr;
  const nextSale =
    input.salePriceInr !== undefined ? roundInr(input.salePriceInr) : existing.salePriceInr;
  const nextStock =
    input.stockQuantity !== undefined ? input.stockQuantity : existing.stockQuantity;

  if (nextOriginal <= 0 || nextSale <= 0) {
    throw new Error('Prices must be greater than zero.');
  }
  if (nextSale > nextOriginal) {
    throw new Error('Sale price cannot exceed original price.');
  }
  if (!Number.isInteger(nextStock) || nextStock < 0) {
    throw new Error('Stock quantity must be a whole number zero or greater.');
  }

  const nextImageUrl =
    input.imageUrl &&
    (input.imageUrl.startsWith('/uploads/') || input.imageUrl.startsWith('/assets/agrimart/'))
      ? input.imageUrl
      : existing.imageUrl;

  db.prepare(
    `
    UPDATE agrimart_products
    SET
      category_id = ?,
      name_en = ?,
      name_kn = ?,
      name_hi = ?,
      description_en = ?,
      unit_label = ?,
      original_price_inr = ?,
      sale_price_inr = ?,
      max_redeemable_points = ?,
      stock_quantity = ?,
      image_url = ?,
      is_active = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(
    input.categoryId ?? existing.categoryId,
    (input.nameEn ?? existing.nameEn).trim() || existing.nameEn,
    (input.nameKn ?? existing.nameKn).trim() || existing.nameKn,
    (input.nameHi ?? existing.nameHi).trim() || existing.nameHi,
    input.descriptionEn !== undefined ? input.descriptionEn.trim() : existing.descriptionEn,
    (input.unitLabel ?? existing.unitLabel).trim() || existing.unitLabel,
    nextOriginal,
    nextSale,
    input.maxRedeemablePoints !== undefined
      ? input.maxRedeemablePoints
      : existing.maxRedeemablePoints,
    nextStock,
    nextImageUrl,
    input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.isActive ? 1 : 0,
    productId
  );

  recordAuditLog(db, {
    actorUserId: adminUserId,
    actorRole: 'admin',
    action: 'agrimart_product_updated',
    entityType: 'agrimart_product',
    entityId: productId,
  });

  return getProductById(db, productId, { includeInactive: true })!;
}

export function adminUpdateMarketplaceSettings(
  db: DatabaseSync,
  adminUserId: number,
  input: {
    pointsPerUnit: number;
    discountInrPerUnit: number;
    minRedeemPoints: number;
    maxDiscountPercent: number;
    deliveryChargeInr: number;
    freeDeliveryThresholdInr: number;
    codEnabled: boolean;
  }
): AgriMartMarketplaceSettings {
  if (!Number.isInteger(input.pointsPerUnit) || input.pointsPerUnit <= 0) {
    throw new Error('Points per unit must be a positive whole number.');
  }
  if (!Number.isFinite(input.discountInrPerUnit) || input.discountInrPerUnit <= 0) {
    throw new Error('Discount per unit must be greater than zero.');
  }
  if (!Number.isInteger(input.minRedeemPoints) || input.minRedeemPoints < 0) {
    throw new Error('Minimum redemption points must be zero or greater.');
  }
  if (
    !Number.isFinite(input.maxDiscountPercent) ||
    input.maxDiscountPercent < 0 ||
    input.maxDiscountPercent > 100
  ) {
    throw new Error('Maximum discount percent must be between 0 and 100.');
  }
  if (!Number.isFinite(input.deliveryChargeInr) || input.deliveryChargeInr < 0) {
    throw new Error('Delivery charge cannot be negative.');
  }
  if (
    !Number.isFinite(input.freeDeliveryThresholdInr) ||
    input.freeDeliveryThresholdInr < 0
  ) {
    throw new Error('Free delivery threshold cannot be negative.');
  }

  db.prepare(
    `
    UPDATE agrimart_marketplace_settings
    SET
      points_per_unit = ?,
      discount_inr_per_unit = ?,
      min_redeem_points = ?,
      max_discount_percent = ?,
      delivery_charge_inr = ?,
      free_delivery_threshold_inr = ?,
      cod_enabled = ?,
      updated_at = datetime('now')
    WHERE id = 1
  `
  ).run(
    input.pointsPerUnit,
    roundInr(input.discountInrPerUnit),
    input.minRedeemPoints,
    roundInr(input.maxDiscountPercent),
    roundInr(input.deliveryChargeInr),
    roundInr(input.freeDeliveryThresholdInr),
    input.codEnabled ? 1 : 0
  );

  recordAuditLog(db, {
    actorUserId: adminUserId,
    actorRole: 'admin',
    action: 'agrimart_settings_updated',
    entityType: 'agrimart_settings',
    entityId: 1,
    details: input,
  });

  return getMarketplaceSettings(db);
}

export function adminListRecentRewardTransactions(
  db: DatabaseSync,
  limit = 50
): Array<{
  id: number;
  userId: number;
  farmerName: string;
  orderId: number | null;
  orderNumber: string | null;
  entryType: 'redeemed' | 'refunded';
  pointsDelta: number;
  discountInr: number;
  referenceCode: string;
  description: string;
  createdAt: string;
}> {
  const rows = db
    .prepare(
      `
      SELECT
        t.*,
        u.full_name AS farmer_name,
        o.order_number
      FROM agrimart_reward_transactions t
      JOIN users u ON u.id = t.user_id
      LEFT JOIN agrimart_orders o ON o.id = t.order_id
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT ?
    `
    )
    .all(limit) as Array<{
    id: number;
    user_id: number;
    farmer_name: string;
    order_id: number | null;
    order_number: string | null;
    entry_type: 'redeemed' | 'refunded';
    points_delta: number;
    discount_inr: number;
    reference_code: string;
    description: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: Number(row.id),
    userId: Number(row.user_id),
    farmerName: String(row.farmer_name),
    orderId: row.order_id === null ? null : Number(row.order_id),
    orderNumber: row.order_number ? String(row.order_number) : null,
    entryType: row.entry_type,
    pointsDelta: Number(row.points_delta),
    discountInr: Number(row.discount_inr ?? 0),
    referenceCode: String(row.reference_code),
    description: String(row.description),
    createdAt: String(row.created_at),
  }));
}
