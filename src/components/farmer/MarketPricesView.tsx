import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Mic,
  Search,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CommodityMarketSnapshot,
  LanguageCode,
  MarketDatasetSummary,
} from '../../../shared/types';
import {
  getCommodityGroupLabel,
  getLocalizedCropName,
  matchCommoditiesFromQuery,
} from '../../../shared/cropNames';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { readJsonSafe } from '../../utils/api';
import { formatInr, formatIsoDate, formatTonnes } from '../../utils/formatters';

interface MarketPricesViewProps {
  onBack: () => void;
}

export function MarketPricesView({ onBack }: MarketPricesViewProps) {
  const { t, language, setLanguage } = useLanguage();
  const voice = useVoiceIO(language);
  const [spokenAnswerBanner, setSpokenAnswerBanner] = useState<string | null>(null);

  const [summary, setSummary] = useState<MarketDatasetSummary | null>(null);
  const [commodities, setCommodities] = useState<CommodityMarketSnapshot[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCommodity, setExpandedCommodity] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadPrices = useCallback(async (group: string, query: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (group !== 'All') params.set('group', group);
      if (query.trim() !== '') params.set('q', query.trim());

      const [summaryRes, pricesRes] = await Promise.all([
        fetch('/api/market-prices/summary'),
        fetch(`/api/market-prices?${params.toString()}`),
      ]);

      if (!summaryRes.ok || !pricesRes.ok) {
        throw new Error('Could not load agricultural market prices.');
      }

      const [summaryData, pricesData] = (await Promise.all([
        summaryRes.json(),
        pricesRes.json(),
      ])) as [MarketDatasetSummary, { commodities: CommodityMarketSnapshot[] }];

      setSummary(summaryData);
      setCommodities(pricesData.commodities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load market prices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPrices(selectedGroup, searchQuery);
  }, [loadPrices, selectedGroup, searchQuery]);

  const buildSpokenPriceSummary = (
    snap: CommodityMarketSnapshot,
    targetLang: LanguageCode = language
  ): string => {
    const cropName = getLocalizedCropName(snap.commodity, targetLang);
    const modal = snap.latestAvailableModalPrice;
    const modalDate = formatIsoDate(snap.latestAvailableModalPriceDate, targetLang);
    const msp = snap.mspRsPerQuintal;

    if (targetLang === 'kn-IN') {
      const modalPart =
        modal !== null
          ? `${modalDate} ರಂದು ${cropName} ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ ${Math.round(modal)} ರೂಪಾಯಿ ಇದೆ.`
          : `${cropName} ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಈ ವರದಿಯಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ.`;
      const mspPart =
        msp !== null
          ? `ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆ ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ ${Math.round(msp)} ರೂಪಾಯಿ.`
          : `ಈ ವರದಿಯಲ್ಲಿ ${cropName} ಬೆಳೆಗೆ ಕನಿಷ್ಠ ಬೆಂಬಲ ಬೆಲೆ ಲಭ್ಯವಿಲ್ಲ.`;
      return `${modalPart} ${mspPart}`;
    }

    if (targetLang === 'hi-IN') {
      const modalPart =
        modal !== null
          ? `${modalDate} को ${cropName} का बाज़ार मॉडल भाव ${Math.round(modal)} रुपये प्रति क्विंटल है।`
          : `${cropName} का बाज़ार भाव इस रिपोर्ट में उपलब्ध नहीं है।`;
      const mspPart =
        msp !== null
          ? `न्यूनतम समर्थन मूल्य ${Math.round(msp)} रुपये प्रति क्विंटल है।`
          : `इस रिपोर्ट में ${cropName} का न्यूनतम समर्थन मूल्य उपलब्ध नहीं है।`;
      return `${modalPart} ${mspPart}`;
    }

    const modalPart =
      modal !== null
        ? `For ${cropName}, the modal market price on ${modalDate} is ₹${Math.round(modal)} per quintal.`
        : `Modal market price for ${cropName} is not available in this report.`;
    const mspPart =
      msp !== null
        ? `The Minimum Support Price is ₹${Math.round(msp)} per quintal.`
        : `Minimum Support Price is not available for ${cropName} in this dataset.`;
    return `${modalPart} ${mspPart}`;
  };

  const handleVoicePriceQuery = async (transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned) return;
    const detectedLang: LanguageCode = /[\u0C80-\u0CFF]/.test(cleaned)
      ? 'kn-IN'
      : /[\u0900-\u097F]/.test(cleaned)
        ? 'hi-IN'
        : language;
    if (detectedLang !== language) {
      setLanguage(detectedLang);
    }

    setSearchQuery(cleaned);
    setSelectedGroup('All');

    try {
      const matched = matchCommoditiesFromQuery(cleaned);
      if (matched.length > 0) {
        const res = await fetch(`/api/market-prices?q=${encodeURIComponent(cleaned)}`);
        const parsed = await readJsonSafe<{ commodities?: CommodityMarketSnapshot[] }>(res);
        const first = parsed.ok ? parsed.data.commodities?.[0] : undefined;
        if (first) {
          const summaryText = buildSpokenPriceSummary(first, detectedLang);
          setSpokenAnswerBanner(summaryText);
          void voice.speakText(summaryText, { language: detectedLang });
          return;
        }
      }

      // If no single crop keyword matched, ask the multilingual market assistant and read aloud
      const aiRes = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: cleaned, language: detectedLang }),
      });
      const aiParsed = await readJsonSafe<{ replyText?: string; language?: LanguageCode }>(aiRes);
      if (aiParsed.ok && aiParsed.data.replyText) {
        const replyLang = aiParsed.data.language ?? detectedLang;
        setSpokenAnswerBanner(aiParsed.data.replyText);
        void voice.speakText(aiParsed.data.replyText, { language: replyLang });
      }
    } catch {
      // Search results still update normally via loadPrices
    }
  };

  const groupTabs = ['All', ...(summary?.commodityGroups.map((g) => g.group) ?? [])];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={() => {
          voice.stopAudio();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.marketTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.marketSubtitle}
            {summary?.reportDate
              ? ` · ${t.reportDateLabel}: ${formatIsoDate(summary.reportDate, language)}`
              : ''}
          </p>
        </div>

        <div className="flex w-full gap-2 md:w-96">
          <div className="relative flex-1">
            <label htmlFor="market-crop-search" className="sr-only">
              {t.searchCropPlaceholder}
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="market-crop-search"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) setSpokenAnswerBanner(null);
              }}
              placeholder={t.searchCropPlaceholder}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (voice.isRecording) {
                voice.stopRecording();
              } else {
                void voice.startRecording((transcript) => {
                  void handleVoicePriceQuery(transcript);
                });
              }
            }}
            aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
            className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl transition-colors ${
              voice.isRecording
                ? 'bg-red-600 text-white'
                : 'bg-emerald-800 text-white hover:bg-emerald-900'
            }`}
          >
            {voice.isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          {voice.isSpeaking && (
            <button
              type="button"
              onClick={voice.stopAudio}
              aria-label={t.stopAudio}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-red-600 text-white hover:bg-red-700"
            >
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter crops by category"
        className="mt-5 flex flex-wrap gap-2"
      >
        {groupTabs.map((group) => {
          const active = selectedGroup === group;
          return (
            <button
              key={group}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedGroup(group)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              {getCommodityGroupLabel(group, language)}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        {t.dataTransparencyNote}
        {summary?.sourceReport ? ` · ${t.sourceLabel}: ${summary.sourceReport}` : ''}
      </p>

      {(voice.voiceError || error) && (
        <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {voice.voiceError || error}
        </div>
      )}

      {spokenAnswerBanner && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
          <p className="flex-1 font-medium leading-relaxed">{spokenAnswerBanner}</p>
          <button
            type="button"
            onClick={() => void voice.speakText(spokenAnswerBanner, { language })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-50"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.replayAudio}</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
          ))}
        </div>
      ) : commodities.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-lg font-bold text-slate-900">{t.noMatchingCrops}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('All');
              setSearchQuery('');
            }}
            className="mt-4 min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900"
          >
            {t.showAllCrops}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {commodities.map((snap) => {
            const isExpanded = expandedCommodity === snap.commodity;
            const latestModal = snap.latestRecord.modalPriceRsPerQuintal;
            const latestArrival = snap.latestRecord.arrivalMetricTonnes;
            const localizedName = getLocalizedCropName(snap.commodity, language);

            return (
              <article
                key={snap.commodity}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800">
                        {getCommodityGroupLabel(snap.commodityGroup, language)}
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500">
                          {formatIsoDate(snap.reportDate, language)}
                        </span>
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900">{localizedName}</h2>
                      {localizedName !== snap.commodity && (
                        <p className="text-xs text-slate-500">{snap.commodity}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const spoken = buildSpokenPriceSummary(snap, language);
                        setSpokenAnswerBanner(spoken);
                        void voice.speakText(spoken, { language });
                      }}
                      aria-label={`${t.listenToPrice} ${localizedName}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t.listenToPrice}</span>
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t.modalPriceLabel}</p>
                      {latestModal === null ? (
                        <div className="mt-1">
                          <p className="text-base font-bold text-slate-700">{t.notAvailable}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatIsoDate(snap.latestRecord.priceDate, language)}
                            {snap.latestAvailableModalPrice !== null &&
                            snap.latestAvailableModalPriceDate
                              ? ` · ${formatInr(snap.latestAvailableModalPrice)} (${formatIsoDate(
                                  snap.latestAvailableModalPriceDate,
                                  language
                                )})`
                              : ''}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-1">
                          <p className="font-numeric text-xl font-bold text-emerald-900">
                            {formatInr(latestModal)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {t.perQuintal} · {formatIsoDate(snap.latestRecord.priceDate, language)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-medium text-slate-500">{t.mspLabel}</p>
                      {snap.mspRsPerQuintal !== null ? (
                        <div className="mt-1">
                          <p className="font-numeric text-xl font-bold text-slate-900">
                            {formatInr(snap.mspRsPerQuintal)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">{t.perQuintal}</p>
                        </div>
                      ) : (
                        <div className="mt-1">
                          <p className="text-base font-bold text-slate-600">{t.notAvailable}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{t.noMspInDataset}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {t.arrivalLabel}:{' '}
                      <strong className="font-numeric font-semibold text-slate-900">
                        {formatTonnes(latestArrival, t.notAvailable)}
                      </strong>
                    </span>

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedCommodity(isExpanded ? null : snap.commodity)
                      }
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                    >
                      <span>{isExpanded ? t.hideDates : t.threeDayHistory}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                      {snap.history.map((h) => (
                        <div key={h.id} className="flex items-center justify-between text-slate-700">
                          <span className="font-numeric text-slate-500">
                            {formatIsoDate(h.priceDate, language)}
                          </span>
                          <span className="font-numeric font-semibold text-slate-900">
                            {h.modalPriceRsPerQuintal !== null
                              ? formatInr(h.modalPriceRsPerQuintal, t.notAvailable)
                              : t.notAvailable}
                          </span>
                          <span className="font-numeric text-slate-500">
                            {formatTonnes(h.arrivalMetricTonnes, t.notAvailable)}
                          </span>
                        </div>
                      ))}
                      <p className="pt-1 text-[11px] text-slate-500">
                        {t.sourceLabel}: {snap.sourceReport}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
