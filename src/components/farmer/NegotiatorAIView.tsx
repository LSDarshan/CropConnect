import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Send, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type {
  BuyerOffer,
  CropListing,
  NegotiationCounteroffer,
  NegotiatorAnalysisResult,
  PickupOrDelivery,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr } from '../../utils/formatters';
import type { FarmerSection } from './FarmerHome';

interface NegotiatorAIViewProps {
  onBack: () => void;
  onNavigate?: (section: FarmerSection) => void;
  onDataChanged?: () => void;
  initialListingId?: number | null;
  initialOfferId?: number | null;
}

export function NegotiatorAIView({
  onBack,
  onDataChanged,
  initialListingId,
  initialOfferId,
}: NegotiatorAIViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const voice = useVoiceIO(language);

  const [listings, setListings] = useState<CropListing[]>([]);
  const [offers, setOffers] = useState<BuyerOffer[]>([]);
  const [history, setHistory] = useState<NegotiationCounteroffer[]>([]);
  const [selectedListingId, setSelectedListingId] = useState<number | null>(
    initialListingId ?? null
  );
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(initialOfferId ?? null);

  const [analysis, setAnalysis] = useState<NegotiatorAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // Editable counteroffer composer state
  const [editingDraftId, setEditingDraftId] = useState<number | null>(null);
  const [proposedPrice, setProposedPrice] = useState('');
  const [proposedQty, setProposedQty] = useState('');
  const [deliveryType, setDeliveryType] = useState<PickupOrDelivery>('farm_pickup');
  const [messageText, setMessageText] = useState('');

  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [listingsRes, offersRes, negRes] = await Promise.all([
        authFetch('/api/farmer/listings'),
        authFetch('/api/farmer/offers'),
        authFetch('/api/farmer/negotiations'),
      ]);
      const [listingsParsed, offersParsed, negParsed] = await Promise.all([
        readJsonSafe<{ listings?: CropListing[] }>(listingsRes),
        readJsonSafe<{ offers?: BuyerOffer[] }>(offersRes),
        readJsonSafe<{ counteroffers?: NegotiationCounteroffer[] }>(negRes),
      ]);
      const activeListings = (listingsParsed.data.listings ?? []).filter(
        (l) => l.status === 'open' && l.offerCount > 0
      );
      const pendingOffers = (offersParsed.data.offers ?? []).filter((o) => o.status === 'pending');

      setListings(activeListings);
      setOffers(pendingOffers);
      setHistory(negParsed.data.counteroffers ?? []);

      const nextListingId =
        selectedListingId && activeListings.some((l) => l.id === selectedListingId)
          ? selectedListingId
          : activeListings[0]?.id ?? null;
      setSelectedListingId(nextListingId);

      if (nextListingId) {
        const listingOffers = pendingOffers.filter((o) => o.listingId === nextListingId);
        const chosenOffer =
          (selectedOfferId && listingOffers.find((o) => o.id === selectedOfferId)) ||
          listingOffers[0] ||
          null;
        if (chosenOffer) {
          setSelectedOfferId(chosenOffer.id);
          setProposedPrice((prev) => prev || String(chosenOffer.offeredPricePerQuintal));
          setProposedQty((prev) => prev || String(chosenOffer.quantityKg));
          setDeliveryType(chosenOffer.pickupOrDelivery);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Negotiator workspace.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, selectedListingId, selectedOfferId, user]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const listingOffers = offers.filter((o) => o.listingId === selectedListingId);
  const selectedOffer = listingOffers.find((o) => o.id === selectedOfferId) ?? listingOffers[0] ?? null;

  const handleSelectListing = (newId: number) => {
    setSelectedListingId(newId);
    setAnalysis(null);
    setEditingDraftId(null);
    setSuccessNote(null);
    const matching = offers.filter((o) => o.listingId === newId);
    if (matching[0]) {
      setSelectedOfferId(matching[0].id);
      setProposedPrice(String(matching[0].offeredPricePerQuintal));
      setProposedQty(String(matching[0].quantityKg));
      setDeliveryType(matching[0].pickupOrDelivery);
      setMessageText('');
    }
  };

  const handleSelectOffer = (offerId: number) => {
    setSelectedOfferId(offerId);
    setEditingDraftId(null);
    const match = listingOffers.find((o) => o.id === offerId);
    if (match) {
      setProposedPrice(String(match.offeredPricePerQuintal));
      setProposedQty(String(match.quantityKg));
      setDeliveryType(match.pickupOrDelivery);
    }
  };

  const handleAnalyzeWithAI = async () => {
    if (!selectedListingId) return;
    setAnalyzing(true);
    setError(null);
    setSuccessNote(null);
    try {
      const res = await authFetch('/api/negotiator/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: selectedListingId,
          language,
          targetOfferId: selectedOffer?.id,
        }),
      });
      const parsed = await readJsonSafe<{ analysis?: NegotiatorAnalysisResult; error?: string }>(
        res,
        'Could not analyze offers right now.'
      );
      if (!parsed.ok || !parsed.data.analysis) {
        throw new Error(parsed.error || 'Could not analyze offers right now.');
      }
      const result = parsed.data.analysis;
      setAnalysis(result);
      setEditingDraftId(null);
      setSelectedOfferId(result.recommendedOfferId);
      setProposedPrice(String(result.suggestedCounterPricePerQuintal));
      setProposedQty(String(result.suggestedQuantityKg));
      setDeliveryType(result.suggestedPickupOrDelivery);
      setMessageText(result.draftMessageToBuyer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Negotiator AI failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedOffer) return;
    setBusy(true);
    setError(null);
    setSuccessNote(null);
    try {
      if (editingDraftId) {
        const res = await authFetch(`/api/negotiations/${editingDraftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proposedPricePerQuintal: Number(proposedPrice),
            proposedQuantityKg: Number(proposedQty),
            pickupOrDelivery: deliveryType,
            message: messageText,
          }),
        });
        const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not update draft.');
        if (!parsed.ok) throw new Error(parsed.error || 'Could not update draft.');
      } else {
        const res = await authFetch('/api/negotiations/counteroffer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offerId: selectedOffer.id,
            proposedPricePerQuintal: Number(proposedPrice),
            proposedQuantityKg: Number(proposedQty),
            pickupOrDelivery: deliveryType,
            message: messageText,
            aiSuggestedPricePerQuintal: analysis?.suggestedCounterPricePerQuintal ?? null,
            aiRationale: analysis?.counterofferRationale ?? null,
            sendImmediately: false,
            farmerApproved: false,
          }),
        });
        const parsed = await readJsonSafe<{ counteroffer?: NegotiationCounteroffer; error?: string }>(
          res,
          'Could not save draft.'
        );
        if (!parsed.ok) throw new Error(parsed.error || 'Could not save draft.');
        if (parsed.data.counteroffer) {
          setEditingDraftId(parsed.data.counteroffer.id);
        }
      }
      setSuccessNote(ext.saveDraftBtn);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!selectedOffer) return;
    setBusy(true);
    setError(null);
    setSuccessNote(null);
    try {
      if (editingDraftId) {
        // First persist any last edits, then explicitly send with farmerApproved=true
        const patchRes = await authFetch(`/api/negotiations/${editingDraftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proposedPricePerQuintal: Number(proposedPrice),
            proposedQuantityKg: Number(proposedQty),
            pickupOrDelivery: deliveryType,
            message: messageText,
          }),
        });
        const patchParsed = await readJsonSafe<{ error?: string }>(patchRes, 'Could not save edits.');
        if (!patchParsed.ok) throw new Error(patchParsed.error || 'Could not save edits.');

        const sendRes = await authFetch(`/api/negotiations/${editingDraftId}/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ farmerApproved: true }),
        });
        const sendParsed = await readJsonSafe<{ error?: string }>(sendRes, 'Could not send counteroffer.');
        if (!sendParsed.ok) throw new Error(sendParsed.error || 'Could not send counteroffer.');
      } else {
        const res = await authFetch('/api/negotiations/counteroffer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offerId: selectedOffer.id,
            proposedPricePerQuintal: Number(proposedPrice),
            proposedQuantityKg: Number(proposedQty),
            pickupOrDelivery: deliveryType,
            message: messageText,
            aiSuggestedPricePerQuintal: analysis?.suggestedCounterPricePerQuintal ?? null,
            aiRationale: analysis?.counterofferRationale ?? null,
            sendImmediately: true,
            farmerApproved: true,
          }),
        });
        const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not send counteroffer.');
        if (!parsed.ok) throw new Error(parsed.error || 'Could not send counteroffer.');
      }

      setConfirmSendOpen(false);
      setEditingDraftId(null);
      setSuccessNote(ext.counterStatusLabels.sent);
      await loadWorkspace();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send counteroffer.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDraftIntoEditor = (item: NegotiationCounteroffer) => {
    setSelectedListingId(item.listingId);
    setSelectedOfferId(item.offerId);
    setEditingDraftId(item.id);
    setProposedPrice(String(item.proposedPricePerQuintal));
    setProposedQty(String(item.proposedQuantityKg));
    setDeliveryType(item.pickupOrDelivery);
    setMessageText(item.message);
  };

  const handleCancelCounter = async (counterId: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/negotiations/${counterId}/cancel`, { method: 'POST' });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not cancel counteroffer.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not cancel counteroffer.');
      if (editingDraftId === counterId) setEditingDraftId(null);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel.');
    } finally {
      setBusy(false);
    }
  };

  const speakAnalysis = () => {
    if (!analysis) return;
    if (voice.isSpeaking) {
      voice.stopAudio();
      return;
    }
    const speech = `${analysis.summary} ${analysis.marketComparisonNote} ${analysis.counterofferRationale}`;
    void voice.speakText(speech, { language });
  };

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

      <div className="mt-4 border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {ext.negotiatorTitle}
        </h1>
        <p className="mt-1 text-base text-slate-600">{ext.negotiatorSubtitle}</p>
        <p className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>{ext.negotiatorSafetyNotice}</span>
        </p>
      </div>

      {!user || user.role !== 'farmer' ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-base font-semibold text-slate-800">{t.signInPromptFarmer}</p>
          <button
            type="button"
            onClick={() => openAuthModal('farmer')}
            className="mt-4 min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
          >
            {t.signIn}
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              {error}
            </div>
          )}
          {successNote && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950"
            >
              {successNote}
            </div>
          )}

          {loading ? (
            <div className="mt-6 h-56 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <div className="mt-6 space-y-8">
              {listings.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
                  <p className="text-base font-semibold text-slate-800">
                    {ext.noComparableListings}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left Column: Listing Selection & Gemini Negotiator AI Advice */}
                  <section className="space-y-5 lg:col-span-7">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                          <label
                            htmlFor="negotiator-listing-select"
                            className="block text-xs font-semibold text-slate-600"
                          >
                            {ext.selectListingLabel}
                          </label>
                          <select
                            id="negotiator-listing-select"
                            value={selectedListingId ?? ''}
                            onChange={(e) => handleSelectListing(Number(e.target.value))}
                            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                          >
                            {listings.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.cropName} — {l.quantityKg} kg ({l.offerCount} {t.navBuyerOffers})
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={analyzing || !selectedListingId}
                          onClick={() => void handleAnalyzeWithAI()}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {analyzing ? ext.analyzingNegotiation : ext.analyzeOffersBtn}
                          </span>
                        </button>
                      </div>

                      {analysis && (
                        <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-emerald-800">
                                {ext.suggestedCounterHeading}
                              </p>
                              <p className="font-numeric mt-0.5 text-3xl font-bold text-emerald-950">
                                {formatInr(analysis.suggestedCounterPricePerQuintal)}{' '}
                                <span className="text-sm font-normal text-slate-600">
                                  / {t.perQuintal}
                                </span>
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={speakAnalysis}
                              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-xs font-bold ${
                                voice.isSpeaking
                                  ? 'bg-red-600 text-white'
                                  : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                              }`}
                            >
                              {voice.isSpeaking ? (
                                <VolumeX className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Volume2 className="h-4 w-4" aria-hidden="true" />
                              )}
                              <span>{voice.isSpeaking ? t.stopAudio : t.replayAudio}</span>
                            </button>
                          </div>

                          <p className="text-base leading-relaxed text-slate-800">
                            {analysis.summary}
                          </p>

                          <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs font-semibold text-slate-500">
                              {ext.marketComparisonHeading}
                              {analysis.referenceComparison.reportDate
                                ? ` · ${analysis.referenceComparison.reportDate}`
                                : ''}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-slate-800">
                              {analysis.marketComparisonNote}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-slate-500">
                              {ext.rationaleHeading}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-slate-800">
                              {analysis.counterofferRationale}
                            </p>
                          </div>

                          {analysis.negotiationTips.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-slate-500">
                                {ext.tipsHeading}
                              </p>
                              <ul className="mt-1 space-y-1 text-sm text-slate-700">
                                {analysis.negotiationTips.map((tip, i) => (
                                  <li key={i}>• {tip}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Right Column: Farmer-Controlled Editable Counteroffer Composer */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
                    <h2 className="text-lg font-bold text-slate-900">{ext.composeCounterTitle}</h2>

                    <div className="mt-4 space-y-4">
                      <div>
                        <label
                          htmlFor="neg-target-offer"
                          className="block text-sm font-medium text-slate-700"
                        >
                          {ext.selectBuyerOfferLabel}
                        </label>
                        <select
                          id="neg-target-offer"
                          value={selectedOffer?.id ?? ''}
                          onChange={(e) => handleSelectOffer(Number(e.target.value))}
                          className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                        >
                          {listingOffers.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.buyerBusinessName} — ₹{o.offeredPricePerQuintal}/{t.perQuintal} (
                              {o.quantityKg} kg)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="neg-price"
                            className="block text-sm font-medium text-slate-700"
                          >
                            {ext.proposedPriceLabel}
                          </label>
                          <input
                            id="neg-price"
                            type="number"
                            min={1}
                            value={proposedPrice}
                            onChange={(e) => setProposedPrice(e.target.value)}
                            className="font-numeric mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="neg-qty"
                            className="block text-sm font-medium text-slate-700"
                          >
                            {ext.proposedQtyLabel}
                          </label>
                          <input
                            id="neg-qty"
                            type="number"
                            min={1}
                            max={selectedOffer?.listingQuantityKg}
                            value={proposedQty}
                            onChange={(e) => setProposedQty(e.target.value)}
                            className="font-numeric mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="neg-delivery"
                          className="block text-sm font-medium text-slate-700"
                        >
                          {t.deliveryConditionLabel}
                        </label>
                        <select
                          id="neg-delivery"
                          value={deliveryType}
                          onChange={(e) => setDeliveryType(e.target.value as PickupOrDelivery)}
                          className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-emerald-700 focus:outline-none"
                        >
                          <option value="farm_pickup">{t.deliveryLabels.farm_pickup}</option>
                          <option value="market_delivery">{t.deliveryLabels.market_delivery}</option>
                          <option value="shared_transport">
                            {t.deliveryLabels.shared_transport}
                          </option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="neg-message"
                          className="block text-sm font-medium text-slate-700"
                        >
                          {ext.messageToBuyerLabel}
                        </label>
                        <textarea
                          id="neg-message"
                          rows={3}
                          value={messageText}
                          onChange={(e) => setMessageText(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-emerald-700 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                        <button
                          type="button"
                          disabled={busy || !selectedOffer || !proposedPrice || !proposedQty}
                          onClick={() => void handleSaveDraft()}
                          className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {editingDraftId ? ext.updateDraftBtn : ext.saveDraftBtn}
                        </button>
                        <button
                          type="button"
                          disabled={busy || !selectedOffer || !proposedPrice || !proposedQty}
                          onClick={() => setConfirmSendOpen(true)}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span>{ext.reviewAndSendBtn}</span>
                        </button>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* Counteroffer History Table */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-bold text-slate-900">{ext.negotiationHistoryTitle}</h2>
                {history.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-600">{ext.noNegotiationsYet}</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {history.map((item) => (
                      <article
                        key={item.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-xs text-slate-500">
                            {item.cropName} · {item.buyerBusinessName} ·{' '}
                            <span className="font-semibold text-emerald-800">
                              {ext.counterStatusLabels[item.status]}
                            </span>
                          </p>
                          <p className="mt-1 text-sm text-slate-900">
                            <span className="font-numeric font-bold text-emerald-900">
                              {formatInr(item.proposedPricePerQuintal)} / {t.perQuintal}
                            </span>{' '}
                            · <span className="font-numeric">{item.proposedQuantityKg} kg</span> ·{' '}
                            {t.deliveryLabels[item.pickupOrDelivery]}
                          </p>
                          {item.message && (
                            <p className="mt-1 text-xs text-slate-600">{item.message}</p>
                          )}
                          {item.buyerResponseNote && (
                            <p className="mt-1 text-xs font-medium text-emerald-900">
                              {item.buyerBusinessName}: {item.buyerResponseNote}
                              {item.buyerResponsePricePerQuintal
                                ? ` (${formatInr(item.buyerResponsePricePerQuintal)}/${t.perQuintal})`
                                : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {item.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => handleLoadDraftIntoEditor(item)}
                              className="min-h-[40px] rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                            >
                              {t.editDetailsBtn}
                            </button>
                          )}
                          {(item.status === 'draft' || item.status === 'sent') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleCancelCounter(item.id)}
                              className="min-h-[40px] rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {ext.cancelCounterBtn}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* Explicit Farmer Approval Modal before Sending Counteroffer */}
      {confirmSendOpen && selectedOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-counter-send-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 id="confirm-counter-send-title" className="text-xl font-bold text-slate-900">
              {ext.confirmSendTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{ext.confirmSendWarning}</p>

            <div className="mt-4 rounded-2xl bg-emerald-50/70 p-4 text-sm text-emerald-950">
              <p className="font-bold">{selectedOffer.buyerBusinessName}</p>
              <p className="mt-1">
                {selectedOffer.listingCropName} · {proposedQty} kg ·{' '}
                <strong className="font-numeric">
                  {formatInr(Number(proposedPrice))} / {t.perQuintal}
                </strong>
              </p>
              <p className="mt-1 text-xs">{t.deliveryLabels[deliveryType]}</p>
              {messageText && <p className="mt-2 text-xs italic text-slate-700">“{messageText}”</p>}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmSendOpen(false)}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmSend()}
                className="min-h-[48px] flex-1 rounded-xl bg-emerald-800 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {ext.confirmSendYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
