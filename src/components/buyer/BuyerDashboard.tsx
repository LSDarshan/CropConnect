import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, MapPin, Search, X } from 'lucide-react';
import type {
  BuyerOffer,
  CropListing,
  NegotiationCounteroffer,
  PickupOrDelivery,
  SaleRecord,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr } from '../../utils/formatters';
import { CropIllustration } from '../shared/CropIllustration';
import {
  InvoicesView,
  TransactionHistoryView,
  TransactionReportsView,
} from '../shared/InvoicesAndReportsViews';

type BuyerTab = 'browse' | 'offers' | 'negotiations' | 'invoices' | 'transactions' | 'reports';

export function BuyerDashboard() {
  const { user, authFetch, openAuthModal, refreshNotifications } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];

  const [tab, setTab] = useState<BuyerTab>('browse');
  const [listings, setListings] = useState<CropListing[]>([]);
  const [myOffers, setMyOffers] = useState<BuyerOffer[]>([]);
  const [myDeals, setMyDeals] = useState<SaleRecord[]>([]);
  const [myNegotiations, setMyNegotiations] = useState<NegotiationCounteroffer[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minQuantity, setMinQuantity] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Offer submission / editing modal state
  const [activeListing, setActiveListing] = useState<CropListing | null>(null);
  const [editingOffer, setEditingOffer] = useState<BuyerOffer | null>(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerQuantity, setOfferQuantity] = useState('');
  const [deliveryType, setDeliveryType] = useState<PickupOrDelivery>('farm_pickup');
  const [additionalCharges, setAdditionalCharges] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Buyer negotiation response state
  const [revisingCounterId, setRevisingCounterId] = useState<number | null>(null);
  const [revisedPrice, setRevisedPrice] = useState('');
  const [revisedQty, setRevisedQty] = useState('');
  const [revisedNote, setRevisedNote] = useState('');
  const [negBusyId, setNegBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (locationFilter.trim()) params.set('location', locationFilter.trim());
      if (minQuantity.trim()) params.set('minQuantityKg', minQuantity.trim());

      const listingsRes = await fetch(`/api/listings?${params.toString()}`);
      const listingsParsed = await readJsonSafe<{ listings?: CropListing[] }>(
        listingsRes,
        'Failed to load crop listings.'
      );
      setListings(listingsParsed.data.listings ?? []);

      if (user && user.role === 'buyer') {
        const [offersRes, salesRes, negRes] = await Promise.all([
          authFetch('/api/buyer/offers'),
          authFetch('/api/sales'),
          authFetch('/api/buyer/negotiations'),
        ]);
        const [offersParsed, salesParsed, negParsed] = await Promise.all([
          readJsonSafe<{ offers?: BuyerOffer[] }>(offersRes),
          readJsonSafe<{ sales?: SaleRecord[] }>(salesRes),
          readJsonSafe<{ counteroffers?: NegotiationCounteroffer[] }>(negRes),
        ]);
        if (offersParsed.ok) {
          setMyOffers(offersParsed.data.offers ?? []);
        }
        if (salesParsed.ok) {
          setMyDeals(salesParsed.data.sales ?? []);
        }
        if (negParsed.ok) {
          setMyNegotiations(negParsed.data.counteroffers ?? []);
        }
      } else {
        setMyOffers([]);
        setMyDeals([]);
        setMyNegotiations([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load marketplace data.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, locationFilter, minQuantity, searchQuery, user]);

  useEffect(() => {
    setTab('browse');
  }, [user?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openNewOfferModal = (listing: CropListing) => {
    if (!user || user.role !== 'buyer') {
      openAuthModal('buyer');
      return;
    }
    setEditingOffer(null);
    setActiveListing(listing);
    setOfferPrice(String(listing.expectedPricePerQuintal));
    setOfferQuantity(String(listing.quantityKg));
    setDeliveryType('farm_pickup');
    setAdditionalCharges('');
    setValidUntil('');
    setDeliveryNotes('');
  };

  const openEditOfferModal = (offer: BuyerOffer) => {
    setActiveListing(null);
    setEditingOffer(offer);
    setOfferPrice(String(offer.offeredPricePerQuintal));
    setOfferQuantity(String(offer.quantityKg));
    setDeliveryType(offer.pickupOrDelivery);
    setAdditionalCharges(
      offer.additionalChargesInr !== null && offer.additionalChargesInr !== undefined
        ? String(offer.additionalChargesInr)
        : ''
    );
    setValidUntil(offer.validUntil ?? '');
    setDeliveryNotes(offer.deliveryNotes);
  };

  const handleOfferSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setStatusNotice(null);
    try {
      const parsedCharges =
        additionalCharges.trim() !== '' ? Number(additionalCharges.trim()) : null;
      const parsedValidUntil = validUntil.trim() !== '' ? validUntil.trim() : null;

      if (editingOffer) {
        const res = await authFetch(`/api/offers/${editingOffer.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offeredPricePerQuintal: Number(offerPrice),
            quantityKg: Number(offerQuantity),
            pickupOrDelivery: deliveryType,
            additionalChargesInr: parsedCharges,
            validUntil: parsedValidUntil,
            deliveryNotes,
          }),
        });
        const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not update offer.');
        if (!parsed.ok) throw new Error(parsed.error || 'Could not update offer.');
      } else if (activeListing) {
        const res = await authFetch('/api/offers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            listingId: activeListing.id,
            offeredPricePerQuintal: Number(offerPrice),
            quantityKg: Number(offerQuantity),
            pickupOrDelivery: deliveryType,
            additionalChargesInr: parsedCharges,
            validUntil: parsedValidUntil,
            deliveryNotes,
          }),
        });
        const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not submit offer.');
        if (!parsed.ok) throw new Error(parsed.error || 'Could not submit offer.');
      }
      setActiveListing(null);
      setEditingOffer(null);
      await loadData();
      void refreshNotifications();
      setTab('offers');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Offer submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawOffer = async (offerId: number) => {
    setError(null);
    try {
      const res = await authFetch(`/api/offers/${offerId}/withdraw`, { method: 'POST' });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not withdraw offer.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not withdraw offer.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw offer.');
    }
  };

  const openReviseForm = (counter: NegotiationCounteroffer) => {
    setRevisingCounterId(counter.id);
    setRevisedPrice(String(counter.proposedPricePerQuintal));
    setRevisedQty(String(counter.proposedQuantityKg));
    setRevisedNote('');
  };

  const handleNegotiationAction = async (
    counter: NegotiationCounteroffer,
    action: 'accept' | 'reject' | 'revise'
  ) => {
    setNegBusyId(counter.id);
    setError(null);
    setStatusNotice(null);
    try {
      const payload: Record<string, unknown> = { action };
      if (action === 'revise') {
        payload.revisedPricePerQuintal = Number(revisedPrice);
        payload.revisedQuantityKg = Number(revisedQty);
        payload.pickupOrDelivery = counter.pickupOrDelivery;
        payload.note = revisedNote;
      }

      const res = await authFetch(`/api/negotiations/${counter.id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await readJsonSafe<{
        error?: string;
        invoice?: { invoiceNumber: string } | null;
      }>(res, 'Could not process negotiation response.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not process negotiation response.');

      setRevisingCounterId(null);
      await loadData();
      void refreshNotifications();

      if (action === 'accept') {
        setStatusNotice(
          parsed.data.invoice
            ? `${ext.counterStatusLabels.buyer_accepted} · ${ext.invoiceNumberLabel}: ${parsed.data.invoice.invoiceNumber}`
            : ext.counterStatusLabels.buyer_accepted
        );
        setTab('invoices');
      } else if (action === 'revise') {
        setStatusNotice(ext.counterStatusLabels.buyer_countered);
      } else {
        setStatusNotice(ext.counterStatusLabels.buyer_rejected);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Negotiation action failed.');
    } finally {
      setNegBusyId(null);
    }
  };

  const pendingOffersCount = myOffers.filter((o) => o.status === 'pending').length;
  const openNegotiationsCount = myNegotiations.filter((n) => n.status === 'sent').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-semibold text-emerald-800">
            {user?.role === 'buyer'
              ? `${user.buyerProfile?.businessName || user.fullName} · ${user.buyerProfile?.city || t.buyerRole}`
              : t.buyerRole}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.buyerDashTitle}
          </h1>
        </div>

        {(!user || user.role !== 'buyer') && (
          <button
            type="button"
            onClick={() => openAuthModal('buyer')}
            className="min-h-[48px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            {t.signIn} / {t.register} ({t.buyerRole})
          </button>
        )}
      </div>

      {/* Marketplace Overview Strip */}
      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl bg-emerald-50/70 p-4">
          <dt className="text-xs font-medium text-slate-600">{t.buyerTabBrowse}</dt>
          <dd className="font-numeric mt-1 text-2xl font-bold text-emerald-950">
            {listings.length}
          </dd>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4">
          <dt className="text-xs font-medium text-slate-600">{ext.buyerTabSubmittedOffers}</dt>
          <dd className="font-numeric mt-1 text-2xl font-bold text-slate-900">
            {pendingOffersCount}
          </dd>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4">
          <dt className="text-xs font-medium text-slate-600">{ext.buyerTabNegotiations}</dt>
          <dd className="font-numeric mt-1 text-2xl font-bold text-emerald-800">
            {openNegotiationsCount}
          </dd>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4">
          <dt className="text-xs font-medium text-slate-600">{t.buyerTabAccepted}</dt>
          <dd className="font-numeric mt-1 text-2xl font-bold text-emerald-900">
            {myDeals.length}
          </dd>
        </div>
      </dl>

      {/* Buyer Tabs */}
      <div role="tablist" aria-label="Buyer dashboard sections" className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: 'browse', label: `${t.buyerTabBrowse} (${listings.length})` },
            { id: 'offers', label: `${ext.buyerTabSubmittedOffers} (${myOffers.length})` },
            {
              id: 'negotiations',
              label: `${ext.buyerTabNegotiations}${openNegotiationsCount > 0 ? ` (${openNegotiationsCount})` : ''}`,
            },
            { id: 'invoices', label: ext.buyerTabInvoices },
            { id: 'transactions', label: `${ext.buyerTabTransactions} (${myDeals.length})` },
            { id: 'reports', label: ext.buyerTabReports },
          ] as Array<{ id: BuyerTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setStatusNotice(null);
              setTab(item.id);
            }}
            className={`min-h-[44px] rounded-xl px-4 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-emerald-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950"
        >
          {statusNotice}
        </div>
      )}

      {/* TAB 1: BROWSE CROPS */}
      {tab === 'browse' && (
        <div className="mt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <label htmlFor="buyer-search" className="sr-only">
                {t.searchCropPlaceholder}
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="buyer-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchCropPlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div className="relative">
              <label htmlFor="buyer-location-filter" className="sr-only">
                {t.filterLocationPlaceholder}
              </label>
              <MapPin
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="buyer-location-filter"
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder={t.filterLocationPlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="buyer-min-qty" className="sr-only">
                {t.filterMinQtyPlaceholder}
              </label>
              <input
                id="buyer-min-qty"
                type="number"
                min={0}
                value={minQuantity}
                onChange={(e) => setMinQuantity(e.target.value)}
                placeholder={t.filterMinQtyPlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <p className="text-base font-semibold text-slate-800">{t.noCropsYet}</p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <article
                  key={listing.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-emerald-300"
                >
                  <div className="h-44 w-full">
                    <CropIllustration
                      cropName={listing.cropName}
                      imageUrl={listing.images[0]?.filePath}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-xs text-slate-500">
                        {listing.location} · {listing.farmerName}
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900">{listing.cropName}</h2>
                      {listing.description && (
                        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                          {listing.description}
                        </p>
                      )}

                      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">
                        <div>
                          <dt className="text-xs text-slate-500">{t.farmerExpectedLabel}</dt>
                          <dd className="font-numeric mt-0.5 text-lg font-bold text-emerald-900">
                            {formatInr(listing.expectedPricePerQuintal)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">{t.quantityLabel}</dt>
                          <dd className="font-numeric mt-0.5 text-lg font-bold text-slate-900">
                            {listing.quantityKg} kg
                          </dd>
                        </div>
                      </dl>

                      <p className="mt-2 text-xs text-slate-500">
                        {t.navBuyerOffers}:{' '}
                        <strong className="font-numeric">{listing.offerCount}</strong>
                        {listing.highestOfferPrice
                          ? ` · Top: ${formatInr(listing.highestOfferPrice)}`
                          : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewOfferModal(listing)}
                      className="mt-5 min-h-[48px] w-full rounded-xl bg-emerald-800 text-sm font-bold text-white transition-colors hover:bg-emerald-900"
                    >
                      {t.submitOfferBtn}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SUBMITTED OFFERS */}
      {tab === 'offers' && (
        <div className="mt-6 space-y-4">
          {!user || user.role !== 'buyer' ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <button
                type="button"
                onClick={() => openAuthModal('buyer')}
                className="min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
              >
                {t.signIn} ({t.buyerRole})
              </button>
            </div>
          ) : myOffers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
              {t.noOffersYet}
            </div>
          ) : (
            myOffers.map((offer) => (
              <article
                key={offer.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-xs text-slate-500">
                    {offer.listingLocation} · {offer.farmerName} ·{' '}
                    <span className="font-semibold text-emerald-800">{offer.status}</span> ·{' '}
                    <span>{ext.buyerResponseLabels[offer.buyerResponseStatus]}</span>
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    {offer.listingCropName} — <span className="font-numeric">{offer.quantityKg} kg</span>
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {t.offeredPriceLabel}:{' '}
                    <strong className="font-numeric text-emerald-900">
                      {formatInr(offer.offeredPricePerQuintal)} / {t.perQuintal}
                    </strong>{' '}
                    · {t.deliveryLabels[offer.pickupOrDelivery]}
                    {offer.additionalChargesInr !== null
                      ? ` · ${ext.additionalChargesLabel}: ${formatInr(offer.additionalChargesInr)}`
                      : ''}
                    {offer.validUntil ? ` · ${ext.validityLabel}: ${offer.validUntil}` : ''}
                  </p>
                </div>

                {offer.status === 'pending' && (
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => openEditOfferModal(offer)}
                      className="min-h-[44px] rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      {t.updateOfferBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleWithdrawOffer(offer.id)}
                      className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {t.withdrawOfferBtn}
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 3: NEGOTIATION RESPONSES */}
      {tab === 'negotiations' && (
        <div className="mt-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{ext.buyerNegotiationsTitle}</h2>
            <p className="mt-1 text-sm text-slate-600">{ext.buyerNegotiationsSubtitle}</p>
          </div>

          {!user || user.role !== 'buyer' ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <button
                type="button"
                onClick={() => openAuthModal('buyer')}
                className="min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
              >
                {t.signIn} ({t.buyerRole})
              </button>
            </div>
          ) : myNegotiations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
              {ext.noNegotiationsYet}
            </div>
          ) : (
            myNegotiations.map((counter) => {
              const isRevising = revisingCounterId === counter.id;
              return (
                <article
                  key={counter.id}
                  className={`rounded-2xl border p-5 ${
                    counter.status === 'sent'
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <p className="text-xs text-slate-500">
                        {counter.listingLocation} · {counter.farmerName} ·{' '}
                        <span className="font-bold text-emerald-800">
                          {ext.counterStatusLabels[counter.status]}
                        </span>
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-slate-900">
                        {counter.cropName} —{' '}
                        <span className="font-numeric">{counter.proposedQuantityKg} kg</span>
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {t.deliveryLabels[counter.pickupOrDelivery]}
                      </p>
                      {counter.message && (
                        <p className="mt-2 rounded-xl bg-white/90 p-3 text-sm text-slate-800 ring-1 ring-slate-200/80">
                          “{counter.message}”
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-left sm:text-right">
                      <div>
                        <p className="text-xs text-slate-500">{ext.yourOriginalLabel}</p>
                        <p className="font-numeric mt-0.5 text-base font-semibold text-slate-700">
                          {formatInr(counter.originalPricePerQuintal)} / {t.perQuintal}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-emerald-800">
                          {ext.farmerProposedLabel}
                        </p>
                        <p className="font-numeric mt-0.5 text-2xl font-bold text-emerald-950">
                          {formatInr(counter.proposedPricePerQuintal)}
                        </p>
                        <p className="text-xs text-slate-500">{t.perQuintal}</p>
                      </div>
                    </div>
                  </div>

                  {counter.status === 'sent' && (
                    <div className="mt-4 border-t border-slate-200/80 pt-4">
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={negBusyId === counter.id}
                          onClick={() => void handleNegotiationAction(counter, 'accept')}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{ext.acceptCounterBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={negBusyId === counter.id}
                          onClick={() =>
                            isRevising ? setRevisingCounterId(null) : openReviseForm(counter)
                          }
                          className="min-h-[46px] rounded-xl border border-emerald-300 bg-white px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                        >
                          {ext.reviseOfferBtn}
                        </button>
                        <button
                          type="button"
                          disabled={negBusyId === counter.id}
                          onClick={() => void handleNegotiationAction(counter, 'reject')}
                          className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {ext.declineCounterBtn}
                        </button>
                      </div>

                      {isRevising && (
                        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor={`rev-price-${counter.id}`}
                                className="block text-xs font-semibold text-slate-600"
                              >
                                {ext.revisedPriceLabel}
                              </label>
                              <input
                                id={`rev-price-${counter.id}`}
                                type="number"
                                min={1}
                                value={revisedPrice}
                                onChange={(e) => setRevisedPrice(e.target.value)}
                                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`rev-qty-${counter.id}`}
                                className="block text-xs font-semibold text-slate-600"
                              >
                                {ext.revisedQtyLabel}
                              </label>
                              <input
                                id={`rev-qty-${counter.id}`}
                                type="number"
                                min={1}
                                value={revisedQty}
                                onChange={(e) => setRevisedQty(e.target.value)}
                                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="mt-3">
                            <label
                              htmlFor={`rev-note-${counter.id}`}
                              className="block text-xs font-semibold text-slate-600"
                            >
                              {ext.buyerNoteLabel}
                            </label>
                            <input
                              id={`rev-note-${counter.id}`}
                              type="text"
                              value={revisedNote}
                              onChange={(e) => setRevisedNote(e.target.value)}
                              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                            />
                          </div>

                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              disabled={negBusyId === counter.id || !revisedPrice || !revisedQty}
                              onClick={() => void handleNegotiationAction(counter, 'revise')}
                              className="min-h-[42px] rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                            >
                              {ext.sendRevisedBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevisingCounterId(null)}
                              className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {t.cancelBtn}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: MY INVOICES */}
      {tab === 'invoices' && (
        <InvoicesView embedded onDataChanged={() => void loadData()} />
      )}

      {/* TAB 5: TRANSACTION HISTORY */}
      {tab === 'transactions' && (
        <TransactionHistoryView embedded onDataChanged={() => void loadData()} />
      )}

      {/* TAB 6: GENERATE REPORTS */}
      {tab === 'reports' && <TransactionReportsView embedded />}

      {/* Submit / Edit Buyer Offer Modal */}
      {(activeListing || editingOffer) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="offer-modal-title" className="text-xl font-bold text-slate-900">
                {editingOffer ? t.updateOfferBtn : t.submitOfferBtn}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveListing(null);
                  setEditingOffer(null);
                }}
                aria-label="Close offer modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-1 text-sm text-slate-600">
              {activeListing
                ? `${activeListing.cropName} · ${activeListing.location} (${activeListing.quantityKg} kg available)`
                : `${editingOffer?.listingCropName} · ${editingOffer?.listingLocation}`}
            </p>

            <form onSubmit={handleOfferSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="offer-price" className="block text-sm font-medium text-slate-700">
                  {t.offeredPriceLabel} (₹ / {t.perQuintal})
                </label>
                <input
                  id="offer-price"
                  type="number"
                  required
                  min={1}
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  className="font-numeric mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="offer-qty" className="block text-sm font-medium text-slate-700">
                  {t.quantityRequestedLabel} (kg)
                </label>
                <input
                  id="offer-qty"
                  type="number"
                  required
                  min={1}
                  max={activeListing?.quantityKg ?? editingOffer?.listingQuantityKg}
                  value={offerQuantity}
                  onChange={(e) => setOfferQuantity(e.target.value)}
                  className="font-numeric mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="offer-delivery" className="block text-sm font-medium text-slate-700">
                  {t.deliveryConditionLabel}
                </label>
                <select
                  id="offer-delivery"
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as PickupOrDelivery)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                >
                  <option value="farm_pickup">{t.deliveryLabels.farm_pickup}</option>
                  <option value="market_delivery">{t.deliveryLabels.market_delivery}</option>
                  <option value="shared_transport">{t.deliveryLabels.shared_transport}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="offer-charges"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {ext.additionalChargesOptionalLabel}
                  </label>
                  <input
                    id="offer-charges"
                    type="number"
                    min={0}
                    step="0.01"
                    value={additionalCharges}
                    onChange={(e) => setAdditionalCharges(e.target.value)}
                    placeholder={ext.notSpecified}
                    className="font-numeric mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="offer-valid-until"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {ext.validUntilOptionalLabel}
                  </label>
                  <input
                    id="offer-valid-until"
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="font-numeric mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="offer-notes" className="block text-sm font-medium text-slate-700">
                  {t.notesOptionalLabel}
                </label>
                <textarea
                  id="offer-notes"
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[52px] w-full rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {editingOffer ? t.updateOfferBtn : t.submitOfferBtn}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
