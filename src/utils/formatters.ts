import type { LanguageCode } from '../../shared/types';

export function formatInr(amount: number | null, fallback = 'Not available'): string {
  if (amount === null || !Number.isFinite(amount)) {
    return fallback;
  }
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatTonnes(tonnes: number | null, fallback = 'Not available'): string {
  if (tonnes === null || !Number.isFinite(tonnes)) {
    return fallback;
  }
  return `${tonnes.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} MT`;
}

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_KN = [
  'ಜನವರಿ',
  'ಫೆಬ್ರವರಿ',
  'ಮಾರ್ಚ್',
  'ಏಪ್ರಿಲ್',
  'ಮೇ',
  'ಜೂನ್',
  'ಜುಲೈ',
  'ಆಗಸ್ಟ್',
  'ಸೆಪ್ಟೆಂಬರ್',
  'ಅಕ್ಟೋಬರ್',
  'ನವೆಂಬರ್',
  'ಡಿಸೆಂಬರ್',
];

const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

export function formatIsoDate(isoDate: string | null, language: LanguageCode = 'en-IN'): string {
  if (!isoDate) {
    if (language === 'kn-IN') return 'ಲಭ್ಯವಿಲ್ಲ';
    if (language === 'hi-IN') return 'उपलब्ध नहीं';
    return 'Unavailable';
  }
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  const monthIdx = Number(month) - 1;
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  const monthName =
    language === 'kn-IN'
      ? MONTHS_KN[monthIdx]
      : language === 'hi-IN'
        ? MONTHS_HI[monthIdx]
        : MONTHS_EN[monthIdx];
  return `${Number(day)} ${monthName} ${year}`;
}
