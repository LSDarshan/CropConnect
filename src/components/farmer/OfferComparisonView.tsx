import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Scale, Sparkles } from 'lucide-react';
import type {
  ComparedOfferItem,
  CropListing,
  FarmerOfferPreference,
  OfferComparisonResult,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr } from '../../utils/formatters';
import type { FarmerSection } from './FarmerHome';

interface OfferComparisonViewProps {
  onBack: () => void;
  onNavigate?: (section: FarmerSection, listingId?: number, offerId?: number) => void;
  onDataChanged?: () => void;
  initialListingId?: number | null;
}

const PREFERENCES: FarmerOfferPreference[] = [
  'balanced',
  'highest_payout',
  'farm_pickup',
  'full_quantity',
];

export function OfferComparisonView({
  onBack,
  onNavigate,
  onDataChanged,
  initialListingId,
}: OfferComparisonViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];

  const [listings, setListings] = useState<CropListing[]>([]);
  const [selectedListingId, setSelectedListingId] = useState<number | null>(
    initialListingId ?? null
  );
  const [preference, setPreference] = useState<FarmerOfferPreference>('balanced');
  const [comparison, setComparison] = useState<OfferComparisonResult | null>(null);
  const [loadingListings, setLoadingListings] = useState(true);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmItem, setConfirmItem] = useState<ComparedOfferItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadListings = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoadingListings(false);
      return;
    }
    setLoadingListings(true);
    setError(null);
    try {
      const res = await authFetch('/api/farmer/listings');
      const parsed = await readJsonSafe<{ listings?: CropListing[] }>(
        res,
        'Could not load your crop listings.'
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not load listings.');
      const withOffers = (parsed.data.listings ?? []).filter(
        (l) => l.status === 'open' && l.offerCount > 0
      );
      setListings(withOffers);
      setSelectedListingId((prev) => {
        if (prev && withOffers.some((l) => l.id === prev)) return prev;
        return withOffers[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load listings.');
    } finally {
      setLoadingListings(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  const loadComparison = useCallback(async () => {
    if (!user || user.role !== 'farmer' || !selectedListingId) {
      setComparison(null);
      return;
    }
    setLoadingCompare(true);
    setError(null);
    try {
      const res = await authFetch(
        `/api/farmer/listings/${selectedListingId}/compare-offers?preference=${preference}`
      );
      const parsed = await readJsonSafe<{ comparison?: OfferComparisonResult }>(
        res,
        'Could not compare offers.'
      );
      if (!parsed.ok || !parsed.data.comparison) {
        throw new Error(parsed.error || 'Could not compare offers.');
      }
      setComparison(parsed.data.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Offer comparison failed.');
    } finally {
      setLoadingCompare(false);
    }
  }, [authFetch, preference, selectedListingId, user]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const handleAcceptConfirmed = async () => {
    if (!confirmItem) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/offers/${confirmItem.offer.id}/accept`, {
        method: 'POST',
      });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not accept offer.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not accept offer.');
      setConfirmItem(null);
      onDataChanged?.();
      onNavigate?.('invoices');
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
      await loadListings();
      await loadComparison();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject offer.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <div className="mt-4 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {ext.compareTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">{ext.compareSubtitle}</p>
        </div>

        {selectedListingId && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('negotiator', selectedListingId)}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{ext.openNegotiatorBtn}</span>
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
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              {error}
            </div>
          )}

          {loadingListings ? (
            <div className="mt-6 h-48 animate-pulse rounded-2xl bg-slate-100" />
          ) : listings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">{ext.noComparableListings}</p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('sell')}
                  className="mt-4 min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
                >
                  {t.actionSellTitle}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* Controls Strip: Crop Listing Selector + Preference Selector */}
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-[220px]">
                  <label
                    htmlFor="compare-listing-select"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    {ext.selectListingLabel}
                  </label>
                  <select
                    id="compare-listing-select"
                    value={selectedListingId ?? ''}
                    onChange={(e) => setSelectedListingId(Number(e.target.value))}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.cropName} — {l.quantityKg} kg ({l.offerCount} {t.navBuyerOffers})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600">{ext.preferenceLabel}</p>
                  <div
                    role="group"
                    aria-label={ext.preferenceLabel}
                    className="mt-1.5 flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1"
                  >
                    {PREFERENCES.map((pref) => (
                      <button
                        key={pref}
                        type="button"
                        aria-pressed={preference === pref}
                        onClick={() => setPreference(pref)}
                        className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          preference === pref
                            ? 'bg-emerald-800 text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        {ext.preferences[pref]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {loadingCompare || !comparison ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                  <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
                </div>
              ) : (
                <>
                  {/* Deterministic Differences & Market Reference Summary */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <Scale className="h-5 w-5 text-emerald-800" aria-hidden="true" />
                        <h2 className="text-base font-bold text-slate-900">
                          {comparison.listing.cropName} ({comparison.listing.quantityKg} kg) ·{' '}
                          {ext.differencesHeading}
                        </h2>
                      </div>
                      {comparison.marketReference && (
                        <p className="text-xs text-slate-600">
                          {ext.marketReferenceLabel} ({comparison.marketReference.reportDate}):{' '}
                          <strong className="font-numeric text-slate-900">
                            {comparison.marketReference.latestAvailableModalPrice !== null
                              ? `${formatInr(comparison.marketReference.latestAvailableModalPrice)} / ${t.perQuintal}`
                              : t.notAvailable}
                          </strong>
                        </p>
                      )}
                    </div>

                    <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                      {comparison.differencesSummary.map((line, idx) => (
                        <li key={idx} className="leading-relaxed">
                          • {line}
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Clean Comparison Cards */}
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {comparison.offers.map((item) => {
                      const offer = item.offer;
                      return (
                        <article
                          key={offer.id}
                          className={`flex flex-col justify-between rounded-2xl border p-5 ${
                            item.isBestMatch
                              ? 'border-emerald-600 bg-emerald-50/30'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div>
                            {/* Quiet unboxed metadata kicker — zero-pill discipline */}
                            <p className="text-xs font-semibold text-emerald-800">
                              #{item.preferenceRank}
                              {item.isBestMatch ? ` · ${ext.bestMatchHighlight}` : ''}
                              {item.isHighestPrice ? ` · ${ext.highestPriceHighlight}` : ''}
                            </p>

                            <div className="mt-2 flex items-start justify-between gap-3">
                              <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                  {offer.buyerBusinessName}
                                </h3>
                                <p className="text-xs text-slate-500">
                                  {offer.buyerName}
                                  {offer.buyerCity ? ` · ${offer.buyerCity}` : ''}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-numeric text-2xl font-bold text-emerald-900">
                                  {formatInr(offer.offeredPricePerQuintal)}
                                </p>
                                <p className="text-xs text-slate-500">{t.perQuintal}</p>
                              </div>
                            </div>

                            {item.diffFromHighestPerQuintal < 0 && (
                              <p className="font-numeric mt-1 text-xs font-medium text-amber-800">
                                -{formatInr(Math.abs(item.diffFromHighestPerQuintal))} {t.perQuintal} vs{' '}
                                {ext.highestPriceHighlight}
                              </p>
                            )}

                            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{t.quantityRequestedLabel}</dt>
                                <dd className="font-numeric font-semibold text-slate-900">
                                  {offer.quantityKg} kg ({item.quantityCoveragePercent}%)
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{ext.totalOfferedLabel}</dt>
                                <dd className="font-numeric font-bold text-emerald-950">
                                  {formatInr(item.totalOfferedAmountInr)}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{ext.additionalChargesLabel}</dt>
                                <dd className="font-numeric font-medium text-slate-800">
                                  {item.additionalChargesInr !== null
                                    ? formatInr(item.additionalChargesInr)
                                    : ext.notSpecified}
                                </dd>
                              </div>
                              {item.netPayableAmountInr !== null && (
                                <div className="flex justify-between gap-2">
                                  <dt className="text-slate-500">{ext.netPayableLabel}</dt>
                                  <dd className="font-numeric font-bold text-slate-900">
                                    {formatInr(item.netPayableAmountInr)}
                                  </dd>
                                </div>
                              )}
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{t.deliveryConditionLabel}</dt>
                                <dd className="text-right font-semibold text-slate-900">
                                  {t.deliveryLabels[offer.pickupOrDelivery]}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{ext.validityLabel}</dt>
                                <dd
                                  className={`font-numeric font-medium ${
                                    item.isExpired ? 'text-red-700' : 'text-slate-800'
                                  }`}
                                >
                                  {offer.validUntil ?? ext.notSpecified}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-slate-500">{ext.responseStatusLabel}</dt>
                                <dd className="font-semibold text-slate-800">
                                  {ext.buyerResponseLabels[offer.buyerResponseStatus]}
                                </dd>
                              </div>
                            </dl>

                            <div className="mt-4 border-t border-slate-100 pt-3">
                              <p className="text-xs font-semibold text-slate-500">
                                {ext.importantConditionsHeading}
                              </p>
                              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-700">
                                {item.importantConditions.map((cond, i) => (
                                  <li key={i}>• {cond}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          {offer.status === 'pending' && (
                            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => setConfirmItem(item)}
                                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                <span>{t.acceptOfferBtn}</span>
                              </button>
                              <div className="grid grid-cols-2 gap-2">
                                {onNavigate && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() =>
                                      onNavigate('negotiator', comparison.listing.id, offer.id)
                                    }
                                    className="min-h-[44px] rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                                  >
                                    {ext.navNegotiatorAi}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleReject(offer.id)}
                                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  {t.rejectOfferBtn}
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Explicit Farmer Confirmation Modal before accepting an offer */}
      {confirmItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-confirm-accept-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 id="compare-confirm-accept-title" className="text-xl font-bold text-slate-900">
              {t.confirmAcceptTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.confirmAcceptWarning}</p>

            <div className="mt-4 rounded-2xl bg-emerald-50/70 p-4 text-sm text-emerald-950">
              <p className="font-bold">{confirmItem.offer.buyerBusinessName}</p>
              <p className="mt-1">
                {comparison?.listing.cropName} · {confirmItem.offer.quantityKg} kg ·{' '}
                <strong className="font-numeric">
                  {formatInr(confirmItem.offer.offeredPricePerQuintal)} / {t.perQuintal}
                </strong>
              </p>
              <p className="font-numeric mt-1 font-bold">
                {ext.totalOfferedLabel}: {formatInr(confirmItem.totalOfferedAmountInr)}
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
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
