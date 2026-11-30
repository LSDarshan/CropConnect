import { useState } from 'react';
import { Check, Sprout } from 'lucide-react';
import type { LanguageCode } from '../../../shared/types';
import { TRANSLATIONS } from '../../i18n/translations';

interface LanguageWelcomeProps {
  initialLanguage: LanguageCode;
  onConfirm: (lang: LanguageCode) => void;
}

const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  hint: string;
}> = [
  {
    code: 'kn-IN',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    hint: 'ಮಾತನಾಡಿ · ಬೆಲೆ ತಿಳಿಯಿರಿ · ಬೆಳೆ ಮಾರಿ',
  },
  {
    code: 'hi-IN',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    hint: 'बोलें · भाव जानें · फसल बेचें',
  },
  {
    code: 'en-IN',
    nativeName: 'English',
    englishName: 'English',
    hint: 'Speak · Check Prices · Sell Crops',
  },
];

export function LanguageWelcome({ initialLanguage, onConfirm }: LanguageWelcomeProps) {
  const [selected, setSelected] = useState<LanguageCode>(initialLanguage);
  const t = TRANSLATIONS[selected];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50/70 via-white to-white px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-center gap-2.5 text-emerald-900">
          <Sprout className="h-9 w-9 text-emerald-700" aria-hidden="true" />
          <span className="text-3xl font-bold tracking-tight">CropConnect</span>
        </div>

        <h1 className="mt-6 text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
          {t.chooseLanguageTitle}
        </h1>
        <p className="mt-2 text-center text-base text-slate-600">{t.chooseLanguageSubtitle}</p>

        <div className="mt-8 space-y-3.5" role="radiogroup" aria-label="Choose language">
          {LANGUAGE_OPTIONS.map((opt) => {
            const isSelected = selected === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelected(opt.code)}
                className={`flex min-h-[84px] w-full items-center justify-between rounded-2xl border-2 px-6 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  isSelected
                    ? 'border-emerald-700 bg-emerald-50/70 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-300'
                }`}
              >
                <div>
                  <p className="text-2xl font-bold leading-tight">{opt.nativeName}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {opt.englishName} · {opt.hint}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="h-5 w-5" />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onConfirm(selected)}
          className="mt-8 flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-emerald-800 px-6 text-lg font-bold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          {t.continueBtn}
        </button>
      </div>
    </div>
  );
}
