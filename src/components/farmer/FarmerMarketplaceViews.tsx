import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileText, Scale, Sparkles, Volume2 } from 'lucide-react';
import type { BuyerOffer, CropListing, SaleRecord } from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr } from '../../utils/formatters';
import { CropIllustration } from '../shared/CropIllustration';
import type { FarmerSection } from './FarmerHome';

interface SectionBaseProps {
  onBack: () => void;
  onNavigate?: (section: FarmerSection, listingId?: number, offerId?: number) => void;
  onDataChanged?: () => void;
}

function StatusText({ status, labels }: { status: string; labels: Record<string, string> }) {
  const color =
    status === 'open' || status === 'pending'
      ? 'text-emerald-800'
      : status === 'accepted' || status === 'confirmed' || status === 'completed'
        ? 'text-emerald-900'
        : 'text-slate-500';
  return <span className={`font-semibold ${color}`}>{labels[status] ?? status}</span>;
}

export function MyCropsView({ onBack, onNavigate, onDataChanged }: SectionBaseProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const [listings, setListings] = useState<CropListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/farmer/listings');
      const data = (await res.json()) as { listings?: CropListing[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not load listings.');
      setListings(data.listings ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load listings.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async (listingId: number) => {
    try {
      const res = await authFetch(`/api/listings/${listingId}/cancel`, { method: 'POST' });
      if (!res.ok) throw new Error('Could not cancel listing.');
      await load();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel listing.');
    }
  };

  const statusLabels: Record<string, string> = {
    open: t.statusOpen,
    accepted: t.statusAccepted,
    completed: t.statusCompleted,
    cancelled: t.statusCancelled,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t.myCropsTitle}</h1>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('sell')}
            className="min-h-[48px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            {t.actionSellTitle}
          </button>
        )}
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
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">{t.noCropsYet}</p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('sell')}
                  className="mt-4 min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
                >
                  {t.listFirstCropBtn}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {listings.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <div className="h-40 w-full">
                    <CropIllustration
                      cropName={item.cropName}
                      imageUrl={item.images[0]?.filePath}
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {item.location} · <StatusText status={item.status} labels={statusLabels} />
                        </p>
                        <h2 className="mt-1 text-xl font-bold text-slate-900">{item.cropName}</h2>
                      </div>
                      <div className="text-right">
                        <p className="font-numeric text-lg font-bold text-emerald-900">
                          {formatInr(item.expectedPricePerQuintal)}
                        </p>
                        <p className="text-xs text-slate-500">{t.perQuintal}</p>
                      </div>
                    </div>

                    <p className="mt-2 text-sm text-slate-700">
                      {t.quantityLabel}:{' '}
                      <strong className="font-numeric">{item.quantityDisplay}</strong> ·{' '}
                      {t.navBuyerOffers}:{' '}
                      <strong className="font-numeric">{item.offerCount}</strong>
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                      {item.offerCount > 0 && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('offers')}
                          className="min-h-[44px] flex-1 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                        >
                          {t.navBuyerOffers} ({item.offerCount})
                        </button>
                      )}
                      {item.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => void handleCancel(item.id)}
                          className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {t.cancelBtn}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function BuyerOffersView({ onBack, onNavigate, onDataChanged }: SectionBaseProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const voice = useVoiceIO(language);

  const [offers, setOffers] = useState<BuyerOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOffer, setConfirmOffer] = useState<BuyerOffer | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [aiExplanations, setAiExplanations] = useState<Record<number, string>>({});
  const [comparingListingId, setComparingListingId] = useState<number | null>(null);

  const loadOffers = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/farmer/offers');
      const parsed = await readJsonSafe<{ offers?: BuyerOffer[]; error?: string }>(
        res,
        'Could not load offers.'
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not load offers.');
      setOffers(parsed.data.offers ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buyer offers.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadOffers();
  }, [loadOffers]);

  const handleCompareWithAI = async (listingId: number) => {
    setComparingListingId(listingId);
    setError(null);
    try {
      const res = await authFetch('/api/ai/compare-offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, language }),
      });
      const parsed = await readJsonSafe<{ explanation?: string; error?: string }>(
        res,
        'Could not explain offers right now. Please try again.'
      );
      if (!parsed.ok || !parsed.data.explanation) {
        throw new Error(parsed.error || 'Could not explain offers right now.');
      }
      setAiExplanations((prev) => ({ ...prev, [listingId]: parsed.data.explanation! }));
      void voice.speakText(parsed.data.explanation, { language });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Offer explanation failed.');
    } finally {
      setComparingListingId(null);
    }
  };

  const handleAcceptConfirmed = async () => {
    if (!confirmOffer) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/offers/${confirmOffer.id}/accept`, { method: 'POST' });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not accept offer.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not accept offer.');
      setConfirmOffer(null);
      await loadOffers();
      onDataChanged?.();
      onNavigate?.('sales');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept offer.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (offerId: number) => {
    setActionBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/offers/${offerId}/reject`, { method: 'POST' });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not reject offer.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not reject offer.');
      await loadOffers();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject offer.');
    } finally {
      setActionBusy(false);
    }
  };

  // Group offers by listingId so competing buyer offers appear side-by-side
  const grouped = new Map<number, BuyerOffer[]>();
  for (const offer of offers) {
    const arr = grouped.get(offer.listingId) ?? [];
    arr.push(offer);
    grouped.set(offer.listingId, arr);
  }

  const statusLabels: Record<string, string> = {
    pending: t.statusPending,
    accepted: t.statusAccepted,
    rejected: t.statusRejected,
    withdrawn: t.statusWithdrawn,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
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

      <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">{t.buyerOffersTitle}</h1>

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
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-6 h-48 animate-pulse rounded-2xl bg-slate-100" />
          ) : grouped.size === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">{t.noOffersYet}</p>
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              {Array.from(grouped.entries()).map(([listingId, listingOffers]) => {
                const first = listingOffers[0];
                const pendingCount = listingOffers.filter((o) => o.status === 'pending').length;
                const explanation = aiExplanations[listingId];

                return (
                  <section
                    key={listingId}
                    className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          {first.listingLocation} · {t.expectedPriceLabel}:{' '}
                          <span className="font-numeric font-semibold text-slate-800">
                            {formatInr(first.listingExpectedPrice ?? null)}
                          </span>
                        </p>
                        <h2 className="mt-0.5 text-xl font-bold text-slate-900">
                          {first.listingCropName} ({first.listingQuantityKg} kg)
                        </h2>
                      </div>

                      {pendingCount > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('compare', listingId)}
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                            >
                              <Scale className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                              <span>{ext.navCompareOffers}</span>
                            </button>
                          )}
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('negotiator', listingId)}
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 text-xs font-bold text-white hover:bg-emerald-900"
                            >
                              <Sparkles className="h-4 w-4" aria-hidden="true" />
                              <span>{ext.navNegotiatorAi}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={comparingListingId === listingId}
                            onClick={() => void handleCompareWithAI(listingId)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                          >
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {comparingListingId === listingId
                                ? t.comparingOffers
                                : t.compareWithAiBtn}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    {explanation && (
                      <div className="mt-4 rounded-2xl bg-emerald-50/70 p-4 text-base leading-relaxed text-emerald-950">
                        <div className="flex items-start justify-between gap-3">
                          <p>{explanation}</p>
                          <button
                            type="button"
                            onClick={() => void voice.speakText(explanation)}
                            aria-label={t.replayAudio}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-800 shadow-xs"
                          >
                            <Volume2 className="h-5 w-5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                      {listingOffers.map((offer) => (
                        <article
                          key={offer.id}
                          className={`flex flex-col justify-between rounded-2xl border p-5 ${
                            offer.status === 'accepted'
                              ? 'border-emerald-500 bg-emerald-50/40'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs text-slate-500">
                                  {offer.buyerBusinessType}
                                  {offer.buyerCity ? ` · ${offer.buyerCity}` : ''}
                                </p>
                                <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                                  {offer.buyerBusinessName}
                                </h3>
                                <p className="text-xs text-slate-600">{offer.buyerName}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-numeric text-2xl font-bold text-emerald-900">
                                  {formatInr(offer.offeredPricePerQuintal)}
                                </p>
                                <p className="text-xs text-slate-500">{t.perQuintal}</p>
                              </div>
                            </div>

                            <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-700">
                              <div className="flex justify-between">
                                <dt className="text-slate-500">{t.quantityRequestedLabel}</dt>
                                <dd className="font-numeric font-semibold text-slate-900">
                                  {offer.quantityKg} kg
                                </dd>
                              </div>
                              <div className="flex justify-between">
                                <dt className="text-slate-500">{t.deliveryConditionLabel}</dt>
                                <dd className="font-semibold text-slate-900">
                                  {t.deliveryLabels[offer.pickupOrDelivery]}
                                </dd>
                              </div>
                              <div className="flex justify-between">
                                <dt className="text-slate-500">{t.offerStatusLabel}</dt>
                                <dd>
                                  <StatusText status={offer.status} labels={statusLabels} />
                                </dd>
                              </div>
                            </dl>

                            {offer.deliveryNotes && (
                              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                                {offer.deliveryNotes}
                              </p>
                            )}
                          </div>

                          {offer.status === 'pending' && (
                            <div className="mt-4 flex gap-2.5 border-t border-slate-100 pt-4">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => setConfirmOffer(offer)}
                                className="min-h-[48px] flex-1 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                              >
                                {t.acceptOfferBtn}
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleReject(offer.id)}
                                className="min-h-[48px] rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                              >
                                {t.rejectOfferBtn}
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Explicit Farmer Confirmation Modal before accepting an offer */}
      {confirmOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-accept-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 id="confirm-accept-title" className="text-xl font-bold text-slate-900">
              {t.confirmAcceptTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.confirmAcceptWarning}</p>

            <div className="mt-4 rounded-2xl bg-emerald-50/70 p-4 text-sm text-emerald-950">
              <p className="font-bold">{confirmOffer.buyerBusinessName}</p>
              <p className="mt-1">
                {confirmOffer.listingCropName} · {confirmOffer.quantityKg} kg ·{' '}
                <strong className="font-numeric">
                  {formatInr(confirmOffer.offeredPricePerQuintal)} / {t.perQuintal}
                </strong>
              </p>
              <p className="mt-1 text-xs">{t.deliveryLabels[confirmOffer.pickupOrDelivery]}</p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmOffer(null)}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleAcceptConfirmed()}
                className="min-h-[48px] flex-1 rounded-xl bg-emerald-800 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {t.confirmAcceptYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CompletedSalesView({ onBack, onNavigate, onDataChanged }: SectionBaseProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSales = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/sales');
      const data = (await res.json()) as { sales?: SaleRecord[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not load sales.');
      setSales(data.sales ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const handleMarkComplete = async (saleId: number) => {
    setBusyId(saleId);
    setError(null);
    try {
      const res = await authFetch(`/api/sales/${saleId}/complete`, { method: 'POST' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not mark sale completed.');
      await loadSales();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const statusLabels: Record<string, string> = {
    confirmed: t.statusConfirmed,
    completed: t.statusCompleted,
    cancelled: t.statusCancelled,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">
        {t.completedSalesTitle}
      </h1>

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
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-6 h-40 animate-pulse rounded-2xl bg-slate-100" />
          ) : sales.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">{t.noSalesYet}</p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {sales.map((sale) => (
                <article
                  key={sale.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs text-slate-500">
                        {sale.location} · <StatusText status={sale.status} labels={statusLabels} />
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900">
                        {sale.cropName} — {sale.quantityKg} kg
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {t.buyerLabel}: <strong>{sale.buyerBusinessName}</strong> ({sale.buyerName})
                        · {t.deliveryLabels[sale.pickupOrDelivery]}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-500">{t.totalAmountLabel}</p>
                      <p className="font-numeric text-2xl font-bold text-emerald-900">
                        {formatInr(sale.totalAmountInr)}
                      </p>
                      <p className="font-numeric text-xs text-slate-500">
                        {formatInr(sale.finalPricePerQuintal)} / {t.perQuintal}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                    {sale.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busyId === sale.id}
                        onClick={() => void handleMarkComplete(sale.id)}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        <span>{t.markCompletedBtn}</span>
                      </button>
                    )}
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('invoices')}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        <span>{ext.navMyInvoices}</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
