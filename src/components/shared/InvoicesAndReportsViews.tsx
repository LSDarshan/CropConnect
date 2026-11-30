import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  History,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type {
  PaymentStatus,
  ReportPeriodType,
  SaleRecord,
  SaleStatus,
  SmartInvoiceRecord,
  TransactionIntelligenceResult,
  TransactionReportRecord,
  TransactionReportSummary,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { EXTENSION_TRANSLATIONS } from '../../i18n/extensionTranslations';
import { readJsonSafe } from '../../utils/api';
import { downloadAuthorizedPdf } from '../../utils/downloadPdf';
import { formatInr } from '../../utils/formatters';

interface SharedViewProps {
  onBack?: () => void;
  embedded?: boolean;
  onDataChanged?: () => void;
}

function paymentStatusTone(status: PaymentStatus): string {
  if (status === 'paid') return 'text-emerald-800';
  if (status === 'failed') return 'text-red-700';
  return 'text-amber-800';
}

function saleStatusTone(status: SaleStatus): string {
  if (status === 'completed') return 'text-emerald-900';
  if (status === 'cancelled') return 'text-slate-500';
  return 'text-emerald-800';
}

function formatDateShort(iso: string): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

// ============================================================================
// 1. CROPCONNECT SMART INVOICES VIEW (Role-aware: Farmer & Buyer)
// ============================================================================
export function InvoicesView({ onBack, embedded = false, onDataChanged }: SharedViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const voice = useVoiceIO(language);

  const [invoices, setInvoices] = useState<SmartInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const [explainingId, setExplainingId] = useState<number | null>(null);
  const [aiExplanations, setAiExplanations] = useState<
    Record<number, TransactionIntelligenceResult>
  >({});

  const [editingPaymentSaleId, setEditingPaymentSaleId] = useState<number | null>(null);
  const [paymentDraftStatus, setPaymentDraftStatus] = useState<PaymentStatus>('paid');
  const [paymentDraftRef, setPaymentDraftRef] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const loadInvoices = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/invoices');
      const parsed = await readJsonSafe<{ invoices?: SmartInvoiceRecord[]; error?: string }>(
        res,
        'Could not load invoices.'
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not load invoices.');
      setInvoices(parsed.data.invoices ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const handleDownloadPdf = async (invoice: SmartInvoiceRecord) => {
    setDownloadingId(invoice.id);
    setError(null);
    try {
      await downloadAuthorizedPdf(
        authFetch,
        `/api/invoices/${invoice.id}/download?lang=${encodeURIComponent(language)}`,
        `${invoice.invoiceNumber}.pdf`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download invoice PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExplainInvoice = async (invoice: SmartInvoiceRecord) => {
    setExplainingId(invoice.id);
    setError(null);
    try {
      const res = await authFetch('/api/ai/explain-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: invoice.id, language }),
      });
      const parsed = await readJsonSafe<{
        intelligence?: TransactionIntelligenceResult;
        error?: string;
      }>(res, 'Could not explain this invoice right now.');
      if (!parsed.ok || !parsed.data.intelligence) {
        throw new Error(parsed.error || 'Could not explain this invoice right now.');
      }
      setAiExplanations((prev) => ({ ...prev, [invoice.id]: parsed.data.intelligence! }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice AI explanation failed.');
    } finally {
      setExplainingId(null);
    }
  };

  const openPaymentEditor = (invoice: SmartInvoiceRecord) => {
    setEditingPaymentSaleId(invoice.saleId);
    setPaymentDraftStatus(invoice.paymentStatus);
    setPaymentDraftRef(invoice.paymentReference ?? '');
  };

  const handleSavePayment = async (saleId: number) => {
    setSavingPayment(true);
    setError(null);
    try {
      const res = await authFetch(`/api/sales/${saleId}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentStatus: paymentDraftStatus,
          paymentReference: paymentDraftRef.trim() || null,
        }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(
        res,
        'Could not update payment status.'
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not update payment status.');
      setEditingPaymentSaleId(null);
      await loadInvoices();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment update failed.');
    } finally {
      setSavingPayment(false);
    }
  };

  const toggleSpeak = (intel: TransactionIntelligenceResult) => {
    if (voice.isSpeaking) {
      voice.stopAudio();
      return;
    }
    const text = `${intel.headline}. ${intel.explanation}`;
    void voice.speakText(text, { language });
  };

  const containerClass = embedded
    ? 'mt-6'
    : 'mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8';

  return (
    <div className={containerClass}>
      {!embedded && onBack && (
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
      )}

      <div className={!embedded ? 'mt-4 border-b border-slate-200 pb-5' : 'mb-5'}>
        <h2 className={!embedded ? 'text-2xl font-bold text-slate-900 sm:text-3xl' : 'text-xl font-bold text-slate-900'}>
          {ext.invoicesTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">{ext.invoicesSubtitle}</p>
        <p className="mt-1.5 text-xs font-medium text-slate-500">{ext.nonGstNotice}</p>
      </div>

      {!user ? (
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

          {loading ? (
            <div className="mt-6 space-y-4">
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-slate-800">{ext.noInvoicesYet}</p>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {invoices.map((inv) => {
                const intel = aiExplanations[inv.id];
                const isEditingPayment = editingPaymentSaleId === inv.saleId;

                return (
                  <article
                    key={inv.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-numeric text-xs font-semibold text-slate-500">
                          {ext.invoiceNumberLabel}: <span className="text-slate-900">{inv.invoiceNumber}</span> ·{' '}
                          {ext.transactionIdLabel}: <span className="text-slate-900">{inv.transactionCode}</span> ·{' '}
                          {formatDateShort(inv.generatedAt)}
                        </p>
                        <h3 className="mt-1 text-xl font-bold text-slate-900">
                          {inv.cropName} — <span className="font-numeric">{inv.quantityKg} kg</span>
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {t.farmerRole}: <strong className="text-slate-900">{inv.farmerName}</strong> ({inv.farmerLocation}) ·{' '}
                          {t.buyerRole}: <strong className="text-slate-900">{inv.buyerBusinessName}</strong> ({inv.buyerName})
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-xs text-slate-500">{ext.finalPayableLabel}</p>
                        <p className="font-numeric text-2xl font-bold text-emerald-950">
                          {formatInr(inv.finalPayableInr)}
                        </p>
                        <p className="mt-0.5 text-xs">
                          {ext.paymentStatusLabel}:{' '}
                          <span className={`font-bold ${paymentStatusTone(inv.paymentStatus)}`}>
                            {ext.paymentStatusLabels[inv.paymentStatus]}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Verified Backend Financial Breakdown */}
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-slate-500">{t.offeredPriceLabel}</dt>
                        <dd className="font-numeric mt-0.5 font-semibold text-slate-900">
                          {formatInr(inv.agreedPricePerQuintal)} / {t.perQuintal}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{ext.subtotalLabel}</dt>
                        <dd className="font-numeric mt-0.5 font-semibold text-slate-900">
                          {formatInr(inv.subtotalInr)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{ext.additionalChargesLabel}</dt>
                        <dd className="font-numeric mt-0.5 font-semibold text-slate-900">
                          {inv.additionalChargesInr > 0
                            ? formatInr(inv.additionalChargesInr)
                            : formatInr(0)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{ext.paymentRefLabel}</dt>
                        <dd className="font-numeric mt-0.5 font-semibold text-slate-900">
                          {inv.paymentReference || ext.notSpecified}
                        </dd>
                      </div>
                    </dl>

                    {/* Action Row */}
                    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        disabled={downloadingId === inv.id}
                        onClick={() => void handleDownloadPdf(inv)}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {downloadingId === inv.id ? ext.downloadingPdf : ext.downloadPdfBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={explainingId === inv.id}
                        onClick={() => void handleExplainInvoice(inv)}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {explainingId === inv.id ? ext.explainingAi : ext.explainInvoiceAiBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isEditingPayment
                            ? setEditingPaymentSaleId(null)
                            : openPaymentEditor(inv)
                        }
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        <span>{ext.updatePaymentBtn}</span>
                      </button>
                    </div>

                    {/* Inline Payment Status Editor */}
                    {isEditingPayment && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor={`pay-status-${inv.id}`}
                              className="block text-xs font-semibold text-slate-600"
                            >
                              {ext.paymentStatusLabel}
                            </label>
                            <select
                              id={`pay-status-${inv.id}`}
                              value={paymentDraftStatus}
                              onChange={(e) =>
                                setPaymentDraftStatus(e.target.value as PaymentStatus)
                              }
                              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                            >
                              <option value="pending">{ext.paymentStatusLabels.pending}</option>
                              <option value="paid">{ext.paymentStatusLabels.paid}</option>
                              <option value="failed">{ext.paymentStatusLabels.failed}</option>
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`pay-ref-${inv.id}`}
                              className="block text-xs font-semibold text-slate-600"
                            >
                              {ext.paymentRefLabel}
                            </label>
                            <input
                              id={`pay-ref-${inv.id}`}
                              type="text"
                              value={paymentDraftRef}
                              onChange={(e) => setPaymentDraftRef(e.target.value)}
                              placeholder={ext.paymentRefPlaceholder}
                              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={savingPayment}
                            onClick={() => void handleSavePayment(inv.saleId)}
                            className="min-h-[42px] rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                          >
                            {ext.savePaymentBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPaymentSaleId(null)}
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {t.cancelBtn}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Gemini AI Invoice Explanation Panel */}
                    {intel && (
                      <div className="mt-4 rounded-2xl bg-emerald-50/70 p-4 text-emerald-950">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-emerald-950">{intel.headline}</p>
                            <p className="mt-1 text-sm leading-relaxed text-slate-800">
                              {intel.explanation}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSpeak(intel)}
                            aria-label={voice.isSpeaking ? t.stopAudio : t.replayAudio}
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              voice.isSpeaking
                                ? 'bg-red-600 text-white'
                                : 'bg-white text-emerald-800 shadow-xs'
                            }`}
                          >
                            {voice.isSpeaking ? (
                              <VolumeX className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-5 w-5" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {intel.keyPoints.length > 0 && (
                          <ul className="mt-3 space-y-1 text-xs leading-relaxed text-slate-800">
                            {intel.keyPoints.map((pt, idx) => (
                              <li key={idx}>• {pt}</li>
                            ))}
                          </ul>
                        )}

                        {intel.anomaliesForReview.length > 0 && (
                          <ul className="mt-2.5 space-y-1 border-t border-emerald-200/70 pt-2.5 text-xs font-medium text-amber-900">
                            {intel.anomaliesForReview.map((note, idx) => (
                              <li key={idx}>! {note}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============================================================================
// 2. TRANSACTION HISTORY VIEW (Role-aware: Farmer & Buyer)
// ============================================================================
export function TransactionHistoryView({
  onBack,
  embedded = false,
  onDataChanged,
}: SharedViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];

  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | SaleStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [downloadingSaleId, setDownloadingSaleId] = useState<number | null>(null);

  const loadSales = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/sales');
      const parsed = await readJsonSafe<{ sales?: SaleRecord[]; error?: string }>(
        res,
        'Could not load transactions.'
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not load transactions.');
      setSales(parsed.data.sales ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transactions.');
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
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not mark completed.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not mark completed.');
      await loadSales();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelSale = async (saleId: number) => {
    setBusyId(saleId);
    setError(null);
    try {
      const res = await authFetch(`/api/sales/${saleId}/cancel`, { method: 'POST' });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not cancel sale.');
      if (!parsed.ok) throw new Error(parsed.error || 'Could not cancel sale.');
      await loadSales();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadInvoice = async (sale: SaleRecord) => {
    setDownloadingSaleId(sale.id);
    setError(null);
    try {
      let invoiceId = sale.invoiceId ?? null;
      let invoiceNumber = sale.invoiceNumber ?? `invoice-${sale.id}`;
      if (!invoiceId) {
        // Trigger idempotent backfill if legacy sale had no invoice yet
        const invRes = await authFetch('/api/invoices');
        const invParsed = await readJsonSafe<{ invoices?: SmartInvoiceRecord[] }>(invRes);
        const found = (invParsed.data.invoices ?? []).find((i) => i.saleId === sale.id);
        if (found) {
          invoiceId = found.id;
          invoiceNumber = found.invoiceNumber;
        }
      }
      if (!invoiceId) {
        throw new Error('Invoice not available for this transaction.');
      }
      await downloadAuthorizedPdf(
        authFetch,
        `/api/invoices/${invoiceId}/download?lang=${encodeURIComponent(language)}`,
        `${invoiceNumber}.pdf`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download invoice.');
    } finally {
      setDownloadingSaleId(null);
    }
  };

  const saleStatusLabels: Record<SaleStatus, string> = {
    confirmed: t.statusConfirmed,
    completed: t.statusCompleted,
    cancelled: t.statusCancelled,
  };

  const filtered = sales.filter((s) => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (paymentFilter !== 'all' && s.paymentStatus !== paymentFilter) return false;
    return true;
  });

  const containerClass = embedded
    ? 'mt-6'
    : 'mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8';

  return (
    <div className={containerClass}>
      {!embedded && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span>{t.backHome}</span>
        </button>
      )}

      <div className={!embedded ? 'mt-4 border-b border-slate-200 pb-5' : 'mb-5'}>
        <h2 className={!embedded ? 'text-2xl font-bold text-slate-900 sm:text-3xl' : 'text-xl font-bold text-slate-900'}>
          {ext.txHistoryTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">{ext.txHistorySubtitle}</p>
      </div>

      {!user ? (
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
          {/* Filter Bar */}
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="tx-status-filter"
                className="block text-xs font-semibold text-slate-600"
              >
                {ext.filterByStatus}
              </label>
              <select
                id="tx-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SaleStatus)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="all">{ext.allStatuses}</option>
                <option value="confirmed">{t.statusConfirmed}</option>
                <option value="completed">{t.statusCompleted}</option>
                <option value="cancelled">{t.statusCancelled}</option>
              </select>
            </div>

            <div className="flex-1">
              <label
                htmlFor="tx-payment-filter"
                className="block text-xs font-semibold text-slate-600"
              >
                {ext.filterByPayment}
              </label>
              <select
                id="tx-payment-filter"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentStatus)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="all">{ext.allStatuses}</option>
                <option value="paid">{ext.paymentStatusLabels.paid}</option>
                <option value="pending">{ext.paymentStatusLabels.pending}</option>
                <option value="failed">{ext.paymentStatusLabels.failed}</option>
              </select>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-6 h-44 animate-pulse rounded-2xl bg-slate-100" />
          ) : filtered.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <History className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-slate-800">{t.noSalesYet}</p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {filtered.map((sale) => (
                <article
                  key={sale.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <p className="font-numeric text-xs text-slate-500">
                        {sale.transactionCode} · {formatDateShort(sale.createdAt)} ·{' '}
                        <span className={`font-bold ${saleStatusTone(sale.status)}`}>
                          {saleStatusLabels[sale.status]}
                        </span>{' '}
                        ·{' '}
                        <span className={`font-bold ${paymentStatusTone(sale.paymentStatus)}`}>
                          {ext.paymentStatusLabels[sale.paymentStatus]}
                        </span>
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-slate-900">
                        {sale.cropName} — <span className="font-numeric">{sale.quantityKg} kg</span>
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {user.role === 'farmer' ? (
                          <>
                            {t.buyerLabel}: <strong className="text-slate-900">{sale.buyerBusinessName}</strong> ({sale.buyerName})
                          </>
                        ) : (
                          <>
                            {t.farmerRole}: <strong className="text-slate-900">{sale.farmerName}</strong> ({sale.location})
                          </>
                        )}{' '}
                        · {t.deliveryLabels[sale.pickupOrDelivery]}
                      </p>
                      {sale.paymentReference && (
                        <p className="font-numeric mt-1 text-xs text-slate-500">
                          {ext.paymentRefLabel}: {sale.paymentReference}
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-500">{ext.finalPayableLabel}</p>
                      <p className="font-numeric text-2xl font-bold text-emerald-950">
                        {formatInr(sale.totalAmountInr)}
                      </p>
                      <p className="font-numeric text-xs text-slate-500">
                        {formatInr(sale.finalPricePerQuintal)} / {t.perQuintal}
                        {sale.additionalChargesInr > 0
                          ? ` (+${formatInr(sale.additionalChargesInr)})`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={downloadingSaleId === sale.id}
                      onClick={() => void handleDownloadInvoice(sale)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {downloadingSaleId === sale.id ? ext.downloadingPdf : ext.viewInvoiceBtn}
                      </span>
                    </button>

                    {user.role === 'farmer' && sale.status === 'confirmed' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === sale.id}
                          onClick={() => void handleMarkComplete(sale.id)}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{t.markCompletedBtn}</span>
                        </button>
                        {sale.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            disabled={busyId === sale.id}
                            onClick={() => void handleCancelSale(sale.id)}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            <span>{ext.cancelSaleBtn}</span>
                          </button>
                        )}
                      </>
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

// ============================================================================
// 3. CROPCONNECT TRANSACTION REPORTS & AI INTELLIGENCE VIEW (Farmer & Buyer)
// ============================================================================
const PERIODS: ReportPeriodType[] = ['daily', 'weekly', 'monthly', 'custom'];

function getDefaultDateRange(): { start: string; end: string } {
  const now = new Date();
  const end = now.toISOString().slice(0, 10);
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - 29);
  return { start: startDate.toISOString().slice(0, 10), end };
}

export function TransactionReportsView({
  onBack,
  embedded = false,
}: SharedViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const ext = EXTENSION_TRANSLATIONS[language];
  const voice = useVoiceIO(language);

  const defaultRange = getDefaultDateRange();
  const [period, setPeriod] = useState<ReportPeriodType>('monthly');
  const [startDate, setStartDate] = useState(defaultRange.start);
  const [endDate, setEndDate] = useState(defaultRange.end);

  const [summary, setSummary] = useState<TransactionReportSummary | null>(null);
  const [reports, setReports] = useState<TransactionReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingReportId, setDownloadingReportId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [aiIntel, setAiIntel] = useState<TransactionIntelligenceResult | null>(null);
  const [explaining, setExplaining] = useState(false);

  const loadReportsData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period });
      if (period === 'custom') {
        params.set('startDate', startDate);
        params.set('endDate', endDate);
      }
      const [summaryRes, listRes] = await Promise.all([
        authFetch(`/api/reports/summary?${params.toString()}`),
        authFetch('/api/reports'),
      ]);
      const [summaryParsed, listParsed] = await Promise.all([
        readJsonSafe<{ summary?: TransactionReportSummary; error?: string }>(
          summaryRes,
          'Could not load report summary.'
        ),
        readJsonSafe<{ reports?: TransactionReportRecord[]; error?: string }>(
          listRes,
          'Could not load saved reports.'
        ),
      ]);
      if (!summaryParsed.ok || !summaryParsed.data.summary) {
        throw new Error(summaryParsed.error || 'Could not compute summary.');
      }
      setSummary(summaryParsed.data.summary);
      setReports(listParsed.data.reports ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transaction reports.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, endDate, period, startDate, user]);

  useEffect(() => {
    setAiIntel(null);
    void loadReportsData();
  }, [loadReportsData]);

  const handleGeneratePdfReport = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await authFetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodType: period,
          startDate: period === 'custom' ? startDate : undefined,
          endDate: period === 'custom' ? endDate : undefined,
          language,
        }),
      });
      const parsed = await readJsonSafe<{
        report?: TransactionReportRecord;
        error?: string;
      }>(res, 'Could not generate PDF report.');
      if (!parsed.ok || !parsed.data.report) {
        throw new Error(parsed.error || 'Could not generate PDF report.');
      }

      const report = parsed.data.report;
      await downloadAuthorizedPdf(
        authFetch,
        `/api/reports/${report.id}/download`,
        `CropConnect-Report-${report.periodType}-${report.startDate}-to-${report.endDate}.pdf`
      );
      await loadReportsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate PDF report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRedownloadReport = async (report: TransactionReportRecord) => {
    setDownloadingReportId(report.id);
    setError(null);
    try {
      await downloadAuthorizedPdf(
        authFetch,
        `/api/reports/${report.id}/download`,
        `CropConnect-Report-${report.periodType}-${report.startDate}-to-${report.endDate}.pdf`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download report PDF.');
    } finally {
      setDownloadingReportId(null);
    }
  };

  const handleExplainTransactions = async () => {
    setExplaining(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/explain-transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodType: period,
          startDate: period === 'custom' ? startDate : undefined,
          endDate: period === 'custom' ? endDate : undefined,
          language,
        }),
      });
      const parsed = await readJsonSafe<{
        intelligence?: TransactionIntelligenceResult;
        error?: string;
      }>(res, 'Could not explain your transaction summary right now.');
      if (!parsed.ok || !parsed.data.intelligence) {
        throw new Error(parsed.error || 'Could not explain transactions.');
      }
      setAiIntel(parsed.data.intelligence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI explanation failed.');
    } finally {
      setExplaining(false);
    }
  };

  const toggleSpeakIntel = () => {
    if (!aiIntel) return;
    if (voice.isSpeaking) {
      voice.stopAudio();
      return;
    }
    const text = `${aiIntel.headline}. ${aiIntel.explanation}`;
    void voice.speakText(text, { language });
  };

  const containerClass = embedded
    ? 'mt-6'
    : 'mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8';

  const title = user?.role === 'buyer' ? ext.reportsTitleBuyer : ext.reportsTitleFarmer;

  return (
    <div className={containerClass}>
      {!embedded && onBack && (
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
      )}

      <div className={!embedded ? 'mt-4 border-b border-slate-200 pb-5' : 'mb-5'}>
        <h2 className={!embedded ? 'text-2xl font-bold text-slate-900 sm:text-3xl' : 'text-xl font-bold text-slate-900'}>
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-600 sm:text-base">{ext.reportsSubtitle}</p>
      </div>

      {!user ? (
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
          {/* Period Filter & Primary Actions */}
          <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div
                role="group"
                aria-label="Report period"
                className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1"
              >
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={period === p}
                    onClick={() => setPeriod(p)}
                    className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      period === p
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {ext.periodLabels[p]}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={explaining || loading}
                  onClick={() => void handleExplainTransactions()}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{explaining ? ext.explainingAi : ext.explainActivityAiBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={generating || loading}
                  onClick={() => void handleGeneratePdfReport()}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{generating ? ext.generatingReport : ext.generatePdfReportBtn}</span>
                </button>
              </div>
            </div>

            {period === 'custom' && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-start-date"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    {ext.startDateLabel}
                  </label>
                  <input
                    id="report-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="report-end-date"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    {ext.endDateLabel}
                  </label>
                  <input
                    id="report-end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              {error}
            </div>
          )}

          {/* AI Transaction Intelligence Summary Panel */}
          {aiIntel && (
            <section className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-emerald-950">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-emerald-950">{aiIntel.headline}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                    {aiIntel.explanation}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleSpeakIntel}
                  aria-label={voice.isSpeaking ? t.stopAudio : t.replayAudio}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    voice.isSpeaking
                      ? 'bg-red-600 text-white'
                      : 'bg-white text-emerald-800 shadow-xs'
                  }`}
                >
                  {voice.isSpeaking ? (
                    <VolumeX className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {aiIntel.keyPoints.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-slate-800">
                  {aiIntel.keyPoints.map((pt, i) => (
                    <li key={i}>• {pt}</li>
                  ))}
                </ul>
              )}
              {aiIntel.anomaliesForReview.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-emerald-200 pt-2.5 text-xs font-semibold text-amber-900">
                  {aiIntel.anomaliesForReview.map((a, i) => (
                    <li key={i}>! {a}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {loading || !summary ? (
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* Date Range Caption */}
              <p className="font-numeric text-xs font-semibold text-slate-500">
                {ext.periodLabels[summary.periodType]} · {summary.startDate} → {summary.endDate}
              </p>

              {/* 4-Card KPI Strip */}
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    {ext.totalTransactionsLabel}
                  </dt>
                  <dd className="font-numeric mt-1 text-2xl font-bold text-slate-900">
                    {summary.totalTransactions}
                  </dd>
                  <p className="font-numeric mt-1 text-xs text-slate-500">
                    {t.statusCompleted}: {summary.completedCount} · {t.statusConfirmed}:{' '}
                    {summary.pendingCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    {ext.totalQuantityTradedLabel}
                  </dt>
                  <dd className="font-numeric mt-1 text-2xl font-bold text-slate-900">
                    {summary.totalQuantityKg} kg
                  </dd>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <dt className="text-xs font-medium text-emerald-900">
                    {ext.totalTradeValueLabel}
                  </dt>
                  <dd className="font-numeric mt-1 text-2xl font-bold text-emerald-950">
                    {formatInr(summary.totalValueInr)}
                  </dd>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-medium text-slate-500">{ext.paymentStatusLabel}</dt>
                  <dd className="mt-1.5 space-y-0.5 text-xs">
                    <p className="font-numeric font-semibold text-emerald-800">
                      {ext.paidSummaryLabel}: {summary.paymentSummary.paidCount} (
                      {formatInr(summary.paymentSummary.paidAmountInr)})
                    </p>
                    <p className="font-numeric font-semibold text-amber-800">
                      {ext.pendingSummaryLabel}: {summary.paymentSummary.pendingCount} (
                      {formatInr(summary.paymentSummary.pendingAmountInr)})
                    </p>
                    {summary.paymentSummary.failedCount > 0 && (
                      <p className="font-numeric font-semibold text-red-700">
                        {ext.failedSummaryLabel}: {summary.paymentSummary.failedCount} (
                        {formatInr(summary.paymentSummary.failedAmountInr)})
                      </p>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Deterministic Anomalies Flagged for Human Review */}
              {summary.anomalies.length > 0 && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-800" aria-hidden="true" />
                    <h3 className="text-base font-bold text-amber-950">{ext.anomaliesHeading}</h3>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-amber-950">
                    {summary.anomalies.map((anomaly) => (
                      <li key={anomaly.code}>
                        <strong>{anomaly.title}:</strong> {anomaly.detail}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Crop-Wise & Counterparty-Wise Summary Tables */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-base font-bold text-slate-900">{ext.cropSummaryHeading}</h3>
                  {summary.cropSummary.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">{t.noSalesYet}</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2 pr-3 font-semibold">{t.cropLabel}</th>
                            <th className="py-2 pr-3 text-right font-semibold">#</th>
                            <th className="py-2 pr-3 text-right font-semibold">kg</th>
                            <th className="py-2 text-right font-semibold">
                              {ext.totalTradeValueLabel}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {summary.cropSummary.map((row) => (
                            <tr key={row.cropName}>
                              <td className="py-2.5 pr-3 font-semibold text-slate-900">
                                {row.cropName}
                              </td>
                              <td className="font-numeric py-2.5 pr-3 text-right text-slate-700">
                                {row.transactionCount}
                              </td>
                              <td className="font-numeric py-2.5 pr-3 text-right text-slate-700">
                                {row.totalQuantityKg}
                              </td>
                              <td className="font-numeric py-2.5 text-right font-bold text-emerald-950">
                                {formatInr(row.totalValueInr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-base font-bold text-slate-900">
                    {user.role === 'farmer' ? ext.buyerSummaryHeading : ext.farmerSummaryHeading}
                  </h3>
                  {summary.counterpartySummary.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">{t.noSalesYet}</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2 pr-3 font-semibold">
                              {user.role === 'farmer' ? t.buyerRole : t.farmerRole}
                            </th>
                            <th className="py-2 pr-3 text-right font-semibold">#</th>
                            <th className="py-2 pr-3 text-right font-semibold">kg</th>
                            <th className="py-2 text-right font-semibold">
                              {ext.totalTradeValueLabel}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {summary.counterpartySummary.map((row) => (
                            <tr key={row.counterpartyId}>
                              <td className="py-2.5 pr-3 font-semibold text-slate-900">
                                {row.counterpartyName}
                              </td>
                              <td className="font-numeric py-2.5 pr-3 text-right text-slate-700">
                                {row.transactionCount}
                              </td>
                              <td className="font-numeric py-2.5 pr-3 text-right text-slate-700">
                                {row.totalQuantityKg}
                              </td>
                              <td className="font-numeric py-2.5 text-right font-bold text-emerald-950">
                                {formatInr(row.totalValueInr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Previously Generated PDF Reports */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-base font-bold text-slate-900">{ext.recentReportsHeading}</h3>
                {reports.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">{ext.noReportsYet}</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {ext.periodLabels[rep.periodType]} ·{' '}
                            <span className="font-numeric">
                              {rep.startDate} → {rep.endDate}
                            </span>
                          </p>
                          <p className="font-numeric mt-0.5 text-xs text-slate-500">
                            {rep.totalTransactions} · {rep.totalQuantityKg} kg ·{' '}
                            {formatInr(rep.totalValueInr)} · {formatDateShort(rep.createdAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={downloadingReportId === rep.id}
                          onClick={() => void handleRedownloadReport(rep)}
                          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {downloadingReportId === rep.id
                              ? ext.downloadingPdf
                              : ext.downloadPdfBtn}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
