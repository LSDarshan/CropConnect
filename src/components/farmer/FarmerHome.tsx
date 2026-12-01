import {
  Award,
  BarChart3,
  CheckCircle2,
  Coins,
  FileText,
  HelpCircle,
  History,
  Inbox,
  Mic,
  Scale,
  ShoppingBag,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  Wheat,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { AGRIMART_TRANSLATIONS } from '../../i18n/agrimartTranslations';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';

export type FarmerSection =
  | 'home'
  | 'voice'
  | 'prices'
  | 'sell'
  | 'my-crops'
  | 'offers'
  | 'compare'
  | 'negotiator'
  | 'sales'
  | 'invoices'
  | 'transactions'
  | 'reports'
  | 'rewards'
  | 'agrimart'
  | 'help';

interface FarmerHomeProps {
  onNavigate: (section: FarmerSection) => void;
  pendingOfferCount: number;
  rewardPoints: number | null;
}

export function FarmerHome({
  onNavigate,
  pendingOfferCount,
  rewardPoints,
}: FarmerHomeProps) {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const mart = AGRIMART_TRANSLATIONS[language];
  const voice = useVoiceIO(language);

  const speakHomeGuide = () => {
    if (voice.isSpeaking) {
      voice.stopAudio();
      return;
    }
    const text = `${t.welcomeGreeting}. ${t.farmerHomeSubtitle} 1: ${t.actionTalkTitle}. 2: ${t.actionPriceTitle}. 3: ${t.actionSellTitle}.`;
    void voice.speakText(text, { language });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Warm, ultra-clear greeting with 1-tap spoken instructions for low-literacy farmers */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-base font-bold text-emerald-800">
            {t.welcomeGreeting}
            {user ? `, ${user.fullName}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            {t.farmerHomeSubtitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={speakHomeGuide}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 text-sm font-bold transition-colors ${
              voice.isSpeaking
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'border-2 border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
            }`}
          >
            {voice.isSpeaking ? (
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            )}
            <span>{voice.isSpeaking ? t.stopAudio : t.listenGuideBtn}</span>
          </button>

          {rewardPoints !== null && (
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 text-sm font-bold text-emerald-900 transition-colors hover:bg-emerald-50"
            >
              <Award className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span className="font-numeric">{rewardPoints}</span>
              <span>{t.navMyRewards}</span>
            </button>
          )}
        </div>
      </div>

      {/* ONLY THREE HUGE PRIMARY ACTIONS — VOICE FIRST, SIMPLE ALWAYS */}
      <section aria-label="Primary actions" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            voice.stopAudio();
            onNavigate('voice');
          }}
          className="group flex min-h-[190px] flex-col items-start justify-between rounded-3xl bg-emerald-800 p-6 text-left text-white shadow-lg shadow-emerald-900/15 transition-transform duration-150 hover:bg-emerald-900 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 md:min-h-[235px] md:p-7"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
            <Mic className="h-9 w-9 text-white" aria-hidden="true" />
          </div>
          <div className="mt-5">
            <h2 className="text-2xl font-bold leading-snug">{t.actionTalkTitle}</h2>
            <p className="mt-1.5 text-base leading-relaxed text-emerald-100">{t.actionTalkDesc}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            voice.stopAudio();
            onNavigate('prices');
          }}
          className="group flex min-h-[190px] flex-col items-start justify-between rounded-3xl border-2 border-emerald-300 bg-emerald-50/70 p-6 text-left text-slate-900 transition-colors duration-150 hover:border-emerald-500 hover:bg-emerald-50 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 md:min-h-[235px] md:p-7"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-800 text-white">
            <Coins className="h-9 w-9" aria-hidden="true" />
          </div>
          <div className="mt-5">
            <h2 className="text-2xl font-bold leading-snug text-emerald-950">
              {t.actionPriceTitle}
            </h2>
            <p className="mt-1.5 text-base leading-relaxed text-slate-700">{t.actionPriceDesc}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            voice.stopAudio();
            onNavigate('sell');
          }}
          className="group flex min-h-[190px] flex-col items-start justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 text-left text-slate-900 transition-colors duration-150 hover:border-emerald-500 hover:bg-emerald-50/30 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 md:min-h-[235px] md:p-7"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-900">
            <Wheat className="h-9 w-9" aria-hidden="true" />
          </div>
          <div className="mt-5">
            <h2 className="text-2xl font-bold leading-snug text-slate-900">{t.actionSellTitle}</h2>
            <p className="mt-1.5 text-base leading-relaxed text-slate-600">{t.actionSellDesc}</p>
          </div>
        </button>
      </section>

      {/* Secondary Farmer Sections — Large, clear, readable buttons */}
      <section aria-label="More farmer sections" className="mt-9 border-t border-slate-200 pt-7">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('agrimart');
            }}
            className="col-span-2 flex min-h-[96px] items-center justify-center gap-3.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50/70 p-4 text-left text-emerald-950 transition-colors hover:border-emerald-600 hover:bg-emerald-100/70"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold leading-snug text-emerald-950">{mart.navAgriMart}</p>
              <p className="mt-0.5 text-xs font-medium text-emerald-800">{mart.tagline}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('my-crops');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <Sprout className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{t.navMyCrops}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('offers');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <Inbox className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>
              {t.navBuyerOffers}
              {pendingOfferCount > 0 ? ` (${pendingOfferCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('compare');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 text-center text-sm font-bold text-emerald-950 transition-colors hover:border-emerald-500 hover:bg-emerald-50"
          >
            <Scale className="h-7 w-7 text-emerald-800" aria-hidden="true" />
            <span>{ext.navCompareOffers}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('negotiator');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 text-center text-sm font-bold text-emerald-950 transition-colors hover:border-emerald-500 hover:bg-emerald-50"
          >
            <Sparkles className="h-7 w-7 text-emerald-800" aria-hidden="true" />
            <span>{ext.navNegotiatorAi}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('invoices');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <FileText className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{ext.navMyInvoices}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('transactions');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <History className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{ext.navTransactionHistory}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('reports');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <BarChart3 className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{ext.navMyReports}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('sales');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <CheckCircle2 className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{t.navCompletedSales}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('rewards');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <Award className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{t.navMyRewards}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              voice.stopAudio();
              onNavigate('help');
            }}
            className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-center text-sm font-bold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <HelpCircle className="h-7 w-7 text-emerald-700" aria-hidden="true" />
            <span>{t.navHelp}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
