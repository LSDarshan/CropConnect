import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Edit3,
  Mic,
  Radio,
  Send,
  ShoppingBag,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AgriMartProduct,
  AssistantReply,
  CommodityMarketSnapshot,
  LanguageCode,
} from '../../../shared/types';
import { getLocalizedCropName } from '../../../shared/cropNames';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { AGRIMART_TRANSLATIONS } from '../../i18n/agrimartTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr, formatIsoDate, formatTonnes } from '../../utils/formatters';
import type { FarmerSection } from './FarmerHome';

interface VoiceAssistantViewProps {
  onBack: () => void;
  onNavigate: (section: FarmerSection) => void;
}

interface ConversationTurn {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  matchedCommodities?: CommodityMarketSnapshot[];
  matchedAgriMartProducts?: AgriMartProduct[];
  suggestedAction?: AssistantReply['suggestedAction'];
}

const VOICE_LANGUAGES: Array<{
  code: LanguageCode;
  nativeName: string;
  greeting: string;
  handsFreeLabel: string;
  hearGreetingLabel: string;
}> = [
  {
    code: 'kn-IN',
    nativeName: 'ಕನ್ನಡ',
    greeting:
      'ನಮಸ್ಕಾರ ರೈತ ಬಾಂಧವರೇ! ನಾನು CropConnect ಧ್ವನಿ ಸಹಾಯಕ. ಬೆಳೆ ಬೆಲೆ, ಬೆಳೆ ಮಾರಾಟ ಅಥವಾ ಖರೀದಿದಾರರ ಆಫರ್ ಬಗ್ಗೆ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ.',
    handsFreeLabel: 'ನಿರಂತರ ಧ್ವನಿ ಮಾತುಕತೆ',
    hearGreetingLabel: 'ಕನ್ನಡ ಧ್ವನಿ ಕೇಳಿ',
  },
  {
    code: 'hi-IN',
    nativeName: 'हिन्दी',
    greeting:
      'नमस्ते किसान भाई! मैं CropConnect वॉइस सहायक हूँ। फसल का भाव, फसल बेचने या खरीदार के ऑफर के बारे में हिन्दी में पूछें।',
    handsFreeLabel: 'लगातार वॉइस बातचीत',
    hearGreetingLabel: 'हिन्दी आवाज़ सुनें',
  },
  {
    code: 'en-IN',
    nativeName: 'English',
    greeting:
      'Hello farmer! I am your CropConnect voice agent. Ask me in English, Kannada, or Hindi about crop prices, selling crops, or buyer offers.',
    handsFreeLabel: 'Auto-listen conversation',
    hearGreetingLabel: 'Hear English voice',
  },
];

export function VoiceAssistantView({ onBack, onNavigate }: VoiceAssistantViewProps) {
  const { t, language, setLanguage } = useLanguage();
  const mart = AGRIMART_TRANSLATIONS[language];
  const { authFetch } = useAuth();
  const voice = useVoiceIO(language);

  const [inputText, setInputText] = useState('');
  const [editingTurnId, setEditingTurnId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handsFreeMode, setHandsFreeMode] = useState(false);

  const activeVoiceLang =
    VOICE_LANGUAGES.find((l) => l.code === language) ?? VOICE_LANGUAGES[0];

  const detectInputLanguage = (text: string, fallback: LanguageCode): LanguageCode => {
    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
    if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
    return fallback;
  };

  const askAssistant = async (questionText: string, langOverride?: LanguageCode) => {
    const cleaned = questionText.trim();
    if (!cleaned) return;
    const targetLang = detectInputLanguage(cleaned, langOverride ?? language);
    if (targetLang !== language) {
      setLanguage(targetLang);
    }

    setError(null);
    setEditingTurnId(null);
    setInputText('');
    setLoading(true);

    const historyPayload = turns.slice(-4).map((turn) => ({
      role: turn.role,
      text: turn.text,
    }));

    const userTurnId = Date.now();
    setTurns((prev) => [...prev, { id: userTurnId, role: 'user', text: cleaned }]);

    try {
      const res = await authFetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: cleaned,
          language: targetLang,
          history: historyPayload,
        }),
      });

      const parsed = await readJsonSafe<AssistantReply & { error?: string }>(
        res,
        'Could not reach the voice assistant right now. Please try again.'
      );

      if (!parsed.ok || !parsed.data.replyText) {
        throw new Error(parsed.error || 'Could not get an answer right now.');
      }

      const replyText = parsed.data.replyText;
      const replyLang = parsed.data.language ?? targetLang;
      setTurns((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: replyText,
          matchedCommodities: parsed.data.matchedCommodities ?? [],
          matchedAgriMartProducts: parsed.data.matchedAgriMartProducts ?? [],
          suggestedAction: parsed.data.suggestedAction ?? null,
        },
      ]);

      // Automatically speak the response aloud in Kannada, Hindi, or English
      void voice.speakText(replyText, {
        language: replyLang,
        onComplete: () => {
          if (handsFreeMode) {
            void voice.startRecording((nextTranscript) => {
              void askAssistant(nextTranscript, replyLang);
            });
          }
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the voice assistant right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMicToggle = () => {
    if (voice.isRecording) {
      voice.stopRecording();
      return;
    }
    void voice.startRecording((transcript) => {
      void askAssistant(transcript, language);
    });
  };

  const handleLanguagePick = (langCode: LanguageCode) => {
    voice.stopAudio();
    setLanguage(langCode);
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    void askAssistant(inputText, language);
  };

  const latestAssistantTurn = [...turns].reverse().find((item) => item.role === 'assistant');

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={() => {
          voice.stopAudio();
          voice.stopRecording();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <div className="mt-5">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t.voiceTitle}</h1>
        <p className="mt-1 text-base text-slate-600">{t.voiceSubtitle}</p>
      </div>

      {/* Simple 3-Language Voice Selector right inside Voice Agent */}
      <div className="mt-5 grid grid-cols-3 gap-2.5" role="group" aria-label={t.switchLanguage}>
        {VOICE_LANGUAGES.map((lang) => {
          const active = language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              aria-pressed={active}
              onClick={() => handleLanguagePick(lang.code)}
              className={`min-h-[48px] rounded-2xl border-2 px-3 text-base font-bold transition-colors ${
                active
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40'
              }`}
            >
              {lang.nativeName}
            </button>
          );
        })}
      </div>

      {/* Giant Voice-First Agent Stage */}
      <div className="mt-5 flex flex-col items-center rounded-3xl border-2 border-emerald-200 bg-emerald-50/60 px-5 py-8 text-center">
        <div className="relative flex items-center justify-center">
          {(voice.isRecording || voice.isSpeaking) && (
            <motion.div
              aria-hidden="true"
              className={`absolute h-36 w-36 rounded-full ${
                voice.isRecording ? 'bg-red-500/20' : 'bg-emerald-500/25'
              }`}
              animate={{ scale: [1, 1.32, 1], opacity: [0.75, 0.15, 0.75] }}
              transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}

          <button
            type="button"
            onClick={handleMicToggle}
            disabled={voice.isTranscribing || loading}
            aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
            className={`relative z-10 flex h-28 w-28 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 disabled:opacity-60 ${
              voice.isRecording
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-emerald-800 text-white hover:bg-emerald-900'
            }`}
          >
            {voice.isRecording ? (
              <Square className="h-10 w-10 fill-current" aria-hidden="true" />
            ) : (
              <Mic className="h-12 w-12" aria-hidden="true" />
            )}
          </button>
        </div>

        <p className="mt-5 text-xl font-bold text-emerald-950">
          {voice.isRecording
            ? t.listeningNow
            : voice.isTranscribing
              ? t.transcribing
              : loading
                ? t.thinking
                : voice.isSpeaking
                  ? `${activeVoiceLang.nativeName} · ${t.replayAudio}...`
                  : t.tapToSpeak}
        </p>

        {/* Voice Agent Controls: Hear Voice Greeting, Replay, Stop, Hands-Free */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={voice.isGeneratingAudio}
            onClick={() =>
              void voice.speakText(
                latestAssistantTurn ? latestAssistantTurn.text : activeVoiceLang.greeting,
                { language }
              )
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-200 hover:bg-emerald-50 disabled:opacity-60"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            <span>
              {voice.isGeneratingAudio
                ? t.generatingAudio
                : latestAssistantTurn
                  ? t.replayAudio
                  : activeVoiceLang.hearGreetingLabel}
            </span>
          </button>

          {voice.isSpeaking && (
            <button
              type="button"
              onClick={voice.stopAudio}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
            >
              <VolumeX className="h-5 w-5" aria-hidden="true" />
              <span>{t.stopAudio}</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={handsFreeMode}
            onClick={() => setHandsFreeMode((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
              handsFreeMode
                ? 'bg-emerald-800 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>{activeVoiceLang.handsFreeLabel}</span>
          </button>
        </div>
      </div>

      {(voice.voiceError || error) && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-base font-medium text-red-900"
        >
          {voice.voiceError || error}
        </div>
      )}

      {/* Clean Conversation Stream (no duplicate recognized-speech banner) */}
      {turns.length > 0 && (
        <div className="mt-6 space-y-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`rounded-2xl p-5 ${
                turn.role === 'user'
                  ? 'ml-4 bg-slate-100 text-slate-900 sm:ml-8'
                  : 'border-2 border-emerald-200 bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-500">
                  {turn.role === 'user' ? t.youSaid : t.brandName}
                </p>

                {turn.role === 'user' && editingTurnId !== turn.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTurnId(turn.id);
                      setEditDraft(turn.text);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-emerald-800 hover:bg-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.editSpeech}</span>
                  </button>
                )}

                {turn.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => void voice.speakText(turn.text, { language })}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.replayAudio}</span>
                  </button>
                )}
              </div>

              {editingTurnId === turn.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void askAssistant(editDraft, language);
                  }}
                  className="mt-2.5 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    aria-label={t.editSpeech}
                    className="min-h-[48px] flex-1 rounded-xl border border-emerald-400 bg-white px-3.5 text-base focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[48px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
                  >
                    {t.sendCorrected}
                  </button>
                </form>
              ) : (
                <p className="mt-1.5 text-lg leading-relaxed">{turn.text}</p>
              )}

              {turn.role === 'assistant' &&
                turn.matchedCommodities &&
                turn.matchedCommodities.length > 0 && (
                  <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                    {turn.matchedCommodities.map((snap) => (
                      <div
                        key={snap.commodity}
                        className="rounded-xl bg-emerald-50/70 p-3.5 text-sm text-slate-800"
                      >
                        <p className="text-base font-bold text-emerald-950">
                          {getLocalizedCropName(snap.commodity, language)} · {snap.commodity}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                          <span>
                            {t.modalPriceLabel}:{' '}
                            <strong className="font-numeric text-emerald-900">
                              {snap.latestAvailableModalPrice !== null
                                ? formatInr(snap.latestAvailableModalPrice)
                                : t.notAvailable}
                            </strong>
                            {snap.latestAvailableModalPriceDate
                              ? ` (${formatIsoDate(snap.latestAvailableModalPriceDate)})`
                              : ''}
                          </span>
                          <span>
                            {t.mspLabel}:{' '}
                            <strong className="font-numeric">
                              {snap.mspRsPerQuintal !== null
                                ? formatInr(snap.mspRsPerQuintal)
                                : t.notAvailable}
                            </strong>
                          </span>
                          <span>
                            {t.arrivalLabel}:{' '}
                            <strong className="font-numeric">
                              {formatTonnes(snap.latestAvailableArrival)}
                            </strong>
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {t.reportDateLabel}: {formatIsoDate(snap.reportDate)} ·{' '}
                          {snap.sourceReport}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

              {turn.role === 'assistant' &&
                turn.matchedAgriMartProducts &&
                turn.matchedAgriMartProducts.length > 0 && (
                  <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                    {turn.matchedAgriMartProducts.map((product) => {
                      const prodName =
                        language === 'kn-IN'
                          ? product.nameKn
                          : language === 'hi-IN'
                            ? product.nameHi
                            : product.nameEn;
                      const catName =
                        language === 'kn-IN'
                          ? product.categoryNameKn
                          : language === 'hi-IN'
                            ? product.categoryNameHi
                            : product.categoryNameEn;
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-slate-800"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={product.imageUrl}
                              alt={prodName}
                              className="h-12 w-12 shrink-0 rounded-lg border border-emerald-200 bg-white object-contain p-1"
                            />
                            <div>
                              <p className="text-base font-bold text-emerald-950">{prodName}</p>
                              <p className="text-xs text-slate-600">
                                {catName} · {product.unitLabel}
                                {product.isDemo ? ` · ${mart.demoItemLabel}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-numeric text-base font-bold text-emerald-900">
                              {formatInr(product.salePriceInr)}
                            </p>
                            {product.maxRedeemablePoints && (
                              <p className="font-numeric text-xs text-slate-600">
                                {mart.saveUpToPoints} {product.maxRedeemablePoints} pts
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              {turn.role === 'assistant' && turn.suggestedAction && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {turn.suggestedAction === 'sell_crop' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('sell')}
                      className="min-h-[44px] rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                    >
                      {t.actionSellTitle}
                    </button>
                  )}
                  {turn.suggestedAction === 'check_price' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('prices')}
                      className="min-h-[44px] rounded-xl bg-emerald-100 px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
                    >
                      {t.actionPriceTitle}
                    </button>
                  )}
                  {turn.suggestedAction === 'view_offers' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('offers')}
                      className="min-h-[44px] rounded-xl bg-emerald-100 px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
                    >
                      {t.navBuyerOffers}
                    </button>
                  )}
                  {turn.suggestedAction === 'open_agrimart' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('agrimart')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                    >
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      <span>{mart.openAgriMartAction}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Easy Tap Questions + Simple Text Input */}
      <div className="mt-7 border-t border-slate-200 pt-6">
        <p className="text-base font-bold text-slate-800">{t.tryAsking}</p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[...t.sampleQuestions, mart.voiceAgriMartSample].map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void askAssistant(q, language)}
              className="min-h-[48px] rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-left text-base font-semibold text-emerald-950 transition-colors hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-60"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleTextSubmit} className="mt-5 flex gap-2.5">
          <label htmlFor="assistant-text-input" className="sr-only">
            {t.typeQuestionPlaceholder}
          </label>
          <input
            id="assistant-text-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t.typeQuestionPlaceholder}
            className="min-h-[54px] flex-1 rounded-2xl border-2 border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !inputText.trim()}
            className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-6 text-base font-bold text-white transition-colors hover:bg-emerald-900 disabled:opacity-50"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
            <span>{t.askButton}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
