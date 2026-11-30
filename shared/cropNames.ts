import type { LanguageCode } from './types';

export interface CropLocalization {
  commodity: string;
  kn: string;
  hi: string;
  en: string;
  aliases: string[];
}

export const CROP_LOCALIZATIONS: CropLocalization[] = [
  {
    commodity: 'Bajra(Pearl Millet/Cumbu)',
    kn: 'ಸಜ್ಜೆ',
    hi: 'बाजरा',
    en: 'Bajra (Pearl Millet)',
    aliases: ['bajra', 'pearl millet', 'cumbu', 'sajje', 'ಸಜ್ಜೆ', 'बाजरा'],
  },
  {
    commodity: 'Barley(Jau)',
    kn: 'ಬಾರ್ಲಿ (ಜವೆ)',
    hi: 'जौ (बार्ली)',
    en: 'Barley (Jau)',
    aliases: ['barley', 'jau', 'jave', 'ಬಾರ್ಲಿ', 'ಜವೆ', 'जौ', 'बार्ली'],
  },
  {
    commodity: 'Jowar(Sorghum)',
    kn: 'ಜೋಳ',
    hi: 'ज्वार',
    en: 'Jowar (Sorghum)',
    aliases: ['jowar', 'sorghum', 'jola', 'ಜೋಳ', 'ज्वार'],
  },
  {
    commodity: 'Maize',
    kn: 'ಮೆಕ್ಕೆಜೋಳ',
    hi: 'मक्का',
    en: 'Maize (Corn)',
    aliases: ['maize', 'corn', 'makka', 'mekkejola', 'ಮೆಕ್ಕೆಜೋಳ', 'ಮೆಕ್ಕೆ ಜೋಳ', 'मक्का', 'भुट्टा'],
  },
  {
    commodity: 'Paddy(Common)',
    kn: 'ಭತ್ತ (ಸಾಮಾನ್ಯ)',
    hi: 'धान (सामान्य)',
    en: 'Paddy (Common)',
    aliases: ['paddy', 'rice', 'bhatta', 'dhan', 'ಭತ್ತ', 'ಅಕ್ಕಿ', 'धान', 'चावल'],
  },
  {
    commodity: 'Paddy(Fine/Superfine/Grade A)',
    kn: 'ಭತ್ತ (ಸಣ್ಣ / ಗ್ರೇಡ್ ಎ)',
    hi: 'धान (ग्रेड ए / बारीक)',
    en: 'Paddy (Grade A / Fine)',
    aliases: ['grade a paddy', 'fine paddy', 'superfine paddy', 'sona masoori', 'ಸಣ್ಣ ಭತ್ತ', 'ಗ್ರೇಡ್ ಎ ಭತ್ತ', 'ग्रेड ए धान'],
  },
  {
    commodity: 'Ragi(Finger Millet)',
    kn: 'ರಾಗಿ',
    hi: 'रागी (मडुआ)',
    en: 'Ragi (Finger Millet)',
    aliases: ['ragi', 'finger millet', 'madua', 'ರಾಗಿ', 'रागी', 'मडुआ'],
  },
  {
    commodity: 'Wheat',
    kn: 'ಗೋಧಿ',
    hi: 'गेहूँ',
    en: 'Wheat',
    aliases: ['wheat', 'gehu', 'gehun', 'godhi', 'ಗೋಧಿ', 'गेहूँ', 'गेहूं'],
  },
  {
    commodity: 'Cotton',
    kn: 'ಹತ್ತಿ',
    hi: 'कपास',
    en: 'Cotton',
    aliases: ['cotton', 'hatti', 'kapas', 'ಹತ್ತಿ', 'कपास', 'रूई'],
  },
  {
    commodity: 'Jute',
    kn: 'ಸೆಣಬು',
    hi: 'जूट (पटसन)',
    en: 'Jute',
    aliases: ['jute', 'patsan', 'senabu', 'ಸೆಣಬು', 'जूट', 'पटसन'],
  },
  {
    commodity: 'Copra',
    kn: 'ಕೊಬ್ಬರಿ',
    hi: 'खोपरा (सूखा नारियल)',
    en: 'Copra (Dried Coconut)',
    aliases: ['copra', 'coconut', 'kobbari', 'khopra', 'ಕೊಬ್ಬರಿ', 'ತೆಂಗಿನಕಾಯಿ', 'खोपरा', 'नारियल'],
  },
  {
    commodity: 'Groundnut',
    kn: 'ಶೇಂಗಾ (ಕಡಲೆಕಾಯಿ)',
    hi: 'मूंगफली',
    en: 'Groundnut (Peanut)',
    aliases: ['groundnut', 'peanut', 'shenga', 'kadalekayi', 'moongfali', 'mungfali', 'ಶೇಂಗಾ', 'ಕಡಲೆಕಾಯಿ', 'मूंगफली', 'मूँगफली'],
  },
  {
    commodity: 'Mustard',
    kn: 'ಸಾಸಿವೆ',
    hi: 'सरसों',
    en: 'Mustard',
    aliases: ['mustard', 'sarson', 'rai', 'sasive', 'ಸಾಸಿವೆ', 'सरसों', 'राई'],
  },
  {
    commodity: 'Safflower',
    kn: 'ಕುಸುಬೆ',
    hi: 'कुसुम',
    en: 'Safflower',
    aliases: ['safflower', 'kusube', 'kusum', 'ಕುಸುಬೆ', 'कुसुम'],
  },
  {
    commodity: 'Sesamum(Sesame,Gingelly,Til)',
    kn: 'ಎಳ್ಳು',
    hi: 'तिल',
    en: 'Sesame (Til / Gingelly)',
    aliases: ['sesamum', 'sesame', 'gingelly', 'til', 'ellu', 'ಎಳ್ಳು', 'तिल'],
  },
  {
    commodity: 'Soyabean',
    kn: 'ಸೋಯಾಬೀನ್',
    hi: 'सोयाबीन',
    en: 'Soyabean',
    aliases: ['soyabean', 'soybean', 'soya', 'ಸೋಯಾಬೀನ್', 'ಸೋಯಾ', 'सोयाबीन'],
  },
  {
    commodity: 'Sunflower/Sunflower Seed',
    kn: 'ಸೂರ್ಯಕಾಂತಿ',
    hi: 'सूरजमुखी',
    en: 'Sunflower Seed',
    aliases: ['sunflower', 'suryakanti', 'surajmukhi', 'ಸೂರ್ಯಕಾಂತಿ', 'सूरजमुखी'],
  },
  {
    commodity: 'Bengal Gram(Gram)(Whole)',
    kn: 'ಕಡಲೆ',
    hi: 'चना',
    en: 'Bengal Gram (Chana)',
    aliases: ['bengal gram', 'chana', 'gram', 'chickpea', 'kadale', 'ಕಡಲೆ', 'चना'],
  },
  {
    commodity: 'Black Gram(Urd Beans)(Whole)',
    kn: 'ಉದ್ದು',
    hi: 'उड़द',
    en: 'Black Gram (Urad)',
    aliases: ['black gram', 'urad', 'urd', 'uddu', 'ಉದ್ದು', 'ಉದ್ದಿನ', 'उड़द', 'उरद'],
  },
  {
    commodity: 'Green Gram(Moong)(Whole)',
    kn: 'ಹೆಸರು ಕಾಳು',
    hi: 'मूंग',
    en: 'Green Gram (Moong)',
    aliases: ['green gram', 'moong', 'mung', 'hesaru', 'ಹೆಸರು', 'ಹೆಸರುಕಾಳು', 'मूंग', 'मूँग'],
  },
  {
    commodity: 'Lentil(Masur)(Whole)',
    kn: 'ಮಸೂರ್ ಬೇಳೆ',
    hi: 'मसूर',
    en: 'Lentil (Masur)',
    aliases: ['lentil', 'masur', 'masoor', 'ಮಸೂರ್', 'मसूर'],
  },
  {
    commodity: 'Red gram/Arhar/Tur(whole)',
    kn: 'ತೊಗರಿ',
    hi: 'अरहर (तूर)',
    en: 'Red Gram (Tur / Arhar)',
    aliases: ['red gram', 'arhar', 'tur', 'toor', 'togari', 'ತೊಗರಿ', 'अरहर', 'तूर'],
  },
  {
    commodity: 'Onion',
    kn: 'ಈರುಳ್ಳಿ',
    hi: 'प्याज',
    en: 'Onion',
    aliases: ['onion', 'onions', 'pyaz', 'pyaaz', 'kanda', 'eerulli', 'erulli', 'ಈರುಳ್ಳಿ', 'ಉಳ್ಳಾಗಡ್ಡಿ', 'प्याज', 'प्याज़', 'कांदा'],
  },
  {
    commodity: 'Potato',
    kn: 'ಆಲೂಗಡ್ಡೆ',
    hi: 'आलू',
    en: 'Potato',
    aliases: ['potato', 'potatoes', 'aloo', 'alu', 'alugadde', 'batate', 'ಆಲೂಗಡ್ಡೆ', 'ಬಟಾಟೆ', 'आलू'],
  },
  {
    commodity: 'Tomato',
    kn: 'ಟೊಮೇಟೊ',
    hi: 'टमाटर',
    en: 'Tomato',
    aliases: ['tomato', 'tomatoes', 'tamatar', 'tamaatar', 'ಟೊಮೇಟೊ', 'ಟೊಮ್ಯಾಟೊ', 'ಟೊಮೆಟೊ', 'टमाटर'],
  },
];

const LOCALIZATION_BY_COMMODITY = new Map<string, CropLocalization>(
  CROP_LOCALIZATIONS.map((entry) => [entry.commodity.toLowerCase(), entry])
);

export function getLocalizedCropName(commodity: string, lang: LanguageCode): string {
  const entry = LOCALIZATION_BY_COMMODITY.get(commodity.toLowerCase());
  if (!entry) return commodity;
  if (lang === 'kn-IN') return entry.kn;
  if (lang === 'hi-IN') return entry.hi;
  return entry.en;
}

export function getCommodityGroupLabel(group: string, lang: LanguageCode): string {
  const map: Record<string, { kn: string; hi: string; en: string }> = {
    All: { kn: 'ಎಲ್ಲಾ ಬೆಳೆಗಳು', hi: 'सभी फसलें', en: 'All Crops' },
    Cereals: { kn: 'ಧಾನ್ಯಗಳು', hi: 'अनाज', en: 'Cereals' },
    Vegetables: { kn: 'ತರಕಾರಿಗಳು', hi: 'सब्जियाँ', en: 'Vegetables' },
    Pulses: { kn: 'ಬೇಳೆಕಾಳುಗಳು', hi: 'दालें', en: 'Pulses' },
    'Oil Seeds': { kn: 'ಎಣ್ಣೆಕಾಳುಗಳು', hi: 'तिलहन', en: 'Oil Seeds' },
    'Fibre Crops': { kn: 'ನಾರು ಬೆಳೆಗಳು', hi: 'रेशेदार फसलें', en: 'Fibre Crops' },
  };
  const found = map[group];
  if (!found) return group;
  if (lang === 'kn-IN') return found.kn;
  if (lang === 'hi-IN') return found.hi;
  return found.en;
}

/**
 * Matches regional-language (Kannada, Hindi) or English crop mentions inside a search query
 * or natural-language voice transcript against the 25 CSV commodities.
 */
export function matchCommoditiesFromQuery(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const isSingleWordSearch = /^[a-z]+$/.test(normalized) && normalized.length >= 2;
  const matched = new Set<string>();

  for (const entry of CROP_LOCALIZATIONS) {
    const commodityLower = entry.commodity.toLowerCase();
    if (
      (isSingleWordSearch && commodityLower.includes(normalized)) ||
      normalized.includes(commodityLower)
    ) {
      matched.add(entry.commodity);
      continue;
    }

    for (const alias of entry.aliases) {
      const aliasLower = alias.toLowerCase();
      if (/^[a-z\s-]+$/.test(aliasLower)) {
        const escaped = aliasLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordRegex = new RegExp(`\\b${escaped}\\b`, 'i');
        if (
          wordRegex.test(normalized) ||
          (isSingleWordSearch && aliasLower.startsWith(normalized))
        ) {
          matched.add(entry.commodity);
          break;
        }
      } else if (
        normalized.includes(aliasLower) ||
        (normalized.length >= 2 && aliasLower.includes(normalized))
      ) {
        matched.add(entry.commodity);
        break;
      }
    }
  }

  return Array.from(matched);
}

/**
 * Parses natural-language quantity expressions in English, Kannada, or Hindi into kilograms.
 * Examples: "500 kg" -> 500, "5 quintal" -> 500, "500 ಕೆಜಿ" -> 500, "2 ಕ್ವಿಂಟಲ್" -> 200, "5 क्विंटल" -> 500.
 */
export function parseQuantityToKg(input: string): { quantityKg: number; display: string } | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;

  // Convert Kannada & Devanagari digits to ASCII digits
  const asciiDigits = normalized
    .replace(/[೦-೯]/g, (ch) => String(ch.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/,/g, '');

  const match = asciiDigits.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;

  const isTon = /(tonne|ton|mt|ಟನ್|टन)/i.test(asciiDigits);
  const isQuintal = /(quintal|qtl|ಕ್ವಿಂಟಲ್|ಕ್ವಿಂಟಾಲ್|क्विंटल|क्विंटाल)/i.test(asciiDigits);

  if (isTon) {
    const kg = Math.round(value * 1000);
    return { quantityKg: kg, display: `${value} MT (${kg} kg)` };
  }
  if (isQuintal) {
    const kg = Math.round(value * 100);
    return { quantityKg: kg, display: `${value} quintal (${kg} kg)` };
  }

  const kg = Math.round(value);
  return { quantityKg: kg, display: `${kg} kg` };
}

/**
 * Parses price per quintal from natural-language input (e.g. "₹2,000 per quintal", "2000", "೨೦೦೦").
 */
export function parsePricePerQuintal(input: string): number | null {
  const asciiDigits = input
    .trim()
    .replace(/[೦-೯]/g, (ch) => String(ch.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/,/g, '');

  const match = asciiDigits.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  return val;
}
