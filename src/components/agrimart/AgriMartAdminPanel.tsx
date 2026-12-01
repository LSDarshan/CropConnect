import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Lock, PackagePlus, Settings, ShieldCheck, Upload } from 'lucide-react';
import type {
  AgriMartAdminStatus,
  AgriMartCategory,
  AgriMartMarketplaceSettings,
  AgriMartOrder,
  AgriMartOrderStatus,
  AgriMartPaymentStatus,
  AgriMartProduct,
  LanguageCode,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AGRIMART_TRANSLATIONS } from '../../i18n/agrimartTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr } from '../../utils/formatters';

interface AdminRewardTx {
  id: number;
  userId: number;
  farmerName: string;
  orderId: number | null;
  orderNumber: string | null;
  entryType: 'redeemed' | 'refunded';
  pointsDelta: number;
  discountInr: number;
  referenceCode: string;
  description: string;
  createdAt: string;
}

interface AgriMartAdminPanelProps {
  onCatalogOrSettingsChanged: () => Promise<void> | void;
}

const ORDER_STATUS_OPTIONS: AgriMartOrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const PAYMENT_STATUS_OPTIONS: AgriMartPaymentStatus[] = ['pending', 'paid', 'refunded'];

function getCategoryName(cat: AgriMartCategory, lang: LanguageCode): string {
  if (lang === 'kn-IN') return cat.nameKn;
  if (lang === 'hi-IN') return cat.nameHi;
  return cat.nameEn;
}

function getProductName(prod: AgriMartProduct, lang: LanguageCode): string {
  if (lang === 'kn-IN') return prod.nameKn;
  if (lang === 'hi-IN') return prod.nameHi;
  return prod.nameEn;
}

export function AgriMartAdminPanel({ onCatalogOrSettingsChanged }: AgriMartAdminPanelProps) {
  const { user, authFetch, refreshCurrentUser, openAuthModal } = useAuth();
  const { language, t } = useLanguage();
  const mart = AGRIMART_TRANSLATIONS[language];

  const [adminStatus, setAdminStatus] = useState<AgriMartAdminStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);

  const [subTab, setSubTab] = useState<'products' | 'orders' | 'settings' | 'ledger'>('products');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [categories, setCategories] = useState<AgriMartCategory[]>([]);
  const [products, setProducts] = useState<AgriMartProduct[]>([]);
  const [orders, setOrders] = useState<AgriMartOrder[]>([]);
  const [rewardLedger, setRewardLedger] = useState<AdminRewardTx[]>([]);
  const [settings, setSettings] = useState<AgriMartMarketplaceSettings | null>(null);

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [catId, setCatId] = useState<number>(1);
  const [nameEn, setNameEn] = useState('');
  const [nameKn, setNameKn] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [descEn, setDescEn] = useState('');
  const [unitLabel, setUnitLabel] = useState('1 unit');
  const [origPrice, setOrigPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [maxPoints, setMaxPoints] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [imageUrl, setImageUrl] = useState('/assets/agrimart/tool-kit.svg');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // Settings editor state
  const [pointsPerUnit, setPointsPerUnit] = useState('100');
  const [discountPerUnit, setDiscountPerUnit] = useState('10');
  const [minRedeem, setMinRedeem] = useState('100');
  const [maxDiscountPct, setMaxDiscountPct] = useState('50');
  const [deliveryCharge, setDeliveryCharge] = useState('40');
  const [freeThreshold, setFreeThreshold] = useState('1000');
  const [codEnabled, setCodEnabled] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statusRes = await authFetch('/api/agrimart/admin/status');
      const statusParsed = await readJsonSafe<{ status?: AgriMartAdminStatus; error?: string }>(
        statusRes
      );
      if (!statusParsed.ok || !statusParsed.data.status) {
        throw new Error(statusParsed.error || 'Could not check administrator status.');
      }
      setAdminStatus(statusParsed.data.status);

      if (!statusParsed.data.status.isAdmin) {
        setLoading(false);
        return;
      }

      const ovRes = await authFetch('/api/agrimart/admin/overview');
      const ovParsed = await readJsonSafe<{
        categories?: AgriMartCategory[];
        products?: AgriMartProduct[];
        orders?: AgriMartOrder[];
        settings?: AgriMartMarketplaceSettings;
        rewardTransactions?: AdminRewardTx[];
        error?: string;
      }>(ovRes);

      if (!ovParsed.ok) {
        throw new Error(ovParsed.error || 'Could not load AgriMart admin data.');
      }

      const cats = ovParsed.data.categories ?? [];
      setCategories(cats);
      if (cats.length > 0) setCatId(cats[0].id);
      setProducts(ovParsed.data.products ?? []);
      setOrders(ovParsed.data.orders ?? []);
      setRewardLedger(ovParsed.data.rewardTransactions ?? []);
      if (ovParsed.data.settings) {
        const s = ovParsed.data.settings;
        setSettings(s);
        setPointsPerUnit(String(s.pointsPerUnit));
        setDiscountPerUnit(String(s.discountInrPerUnit));
        setMinRedeem(String(s.minRedeemPoints));
        setMaxDiscountPct(String(s.maxDiscountPercent));
        setDeliveryCharge(String(s.deliveryChargeInr));
        setFreeThreshold(String(s.freeDeliveryThresholdInr));
        setCodEnabled(s.codEnabled);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (user) {
      void loadAdminOverview();
    } else {
      setLoading(false);
    }
  }, [user, loadAdminOverview]);

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/agrimart/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Administrator verification failed.');
      }
      setPasscode('');
      await refreshCurrentUser();
      await loadAdminOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify admin passcode.');
    } finally {
      setClaiming(false);
    }
  };

  const openNewProductForm = () => {
    setEditingProductId(null);
    if (categories.length > 0) setCatId(categories[0].id);
    setNameEn('');
    setNameKn('');
    setNameHi('');
    setDescEn('');
    setUnitLabel('1 unit');
    setOrigPrice('');
    setSalePrice('');
    setMaxPoints('');
    setStockQty('15');
    setImageUrl('/assets/agrimart/tool-kit.svg');
    setProductFormOpen(true);
  };

  const openEditProductForm = (prod: AgriMartProduct) => {
    setEditingProductId(prod.id);
    setCatId(prod.categoryId);
    setNameEn(prod.nameEn);
    setNameKn(prod.nameKn);
    setNameHi(prod.nameHi);
    setDescEn(prod.descriptionEn);
    setUnitLabel(prod.unitLabel);
    setOrigPrice(String(prod.originalPriceInr));
    setSalePrice(String(prod.salePriceInr));
    setMaxPoints(prod.maxRedeemablePoints === null ? '' : String(prod.maxRedeemablePoints));
    setStockQty(String(prod.stockQuantity));
    setImageUrl(prod.imageUrl);
    setProductFormOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('photo', file);
      const res = await authFetch('/api/agrimart/admin/upload-image', {
        method: 'POST',
        body: form,
      });
      const parsed = await readJsonSafe<{ imageUrl?: string; error?: string }>(res);
      if (!parsed.ok || !parsed.data.imageUrl) {
        throw new Error(parsed.error || 'Could not upload product image.');
      }
      setImageUrl(parsed.data.imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        categoryId: catId,
        nameEn,
        nameKn: nameKn || nameEn,
        nameHi: nameHi || nameEn,
        descriptionEn: descEn,
        unitLabel,
        originalPriceInr: Number(origPrice),
        salePriceInr: Number(salePrice),
        maxRedeemablePoints: maxPoints.trim() === '' ? null : Number(maxPoints),
        stockQuantity: Number(stockQty),
        imageUrl,
      };
      const url = editingProductId
        ? `/api/agrimart/admin/products/${editingProductId}`
        : '/api/agrimart/admin/products';
      const method = editingProductId ? 'PATCH' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Could not save product.');
      }
      setProductFormOpen(false);
      await loadAdminOverview();
      await onCatalogOrSettingsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (prod: AgriMartProduct) => {
    setError(null);
    try {
      const res = await authFetch(`/api/agrimart/admin/products/${prod.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !prod.isActive }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res);
      if (!parsed.ok) throw new Error(parsed.error || 'Could not update product status.');
      await loadAdminOverview();
      await onCatalogOrSettingsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update product status.');
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    orderStatus: AgriMartOrderStatus,
    paymentStatus?: AgriMartPaymentStatus
  ) => {
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch(`/api/agrimart/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderStatus, paymentStatus }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res);
      if (!parsed.ok) throw new Error(parsed.error || 'Could not update order.');
      await loadAdminOverview();
      await onCatalogOrSettingsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update order status.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/agrimart/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pointsPerUnit: Number(pointsPerUnit),
          discountInrPerUnit: Number(discountPerUnit),
          minRedeemPoints: Number(minRedeem),
          maxDiscountPercent: Number(maxDiscountPct),
          deliveryChargeInr: Number(deliveryCharge),
          freeDeliveryThresholdInr: Number(freeThreshold),
          codEnabled,
        }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res);
      if (!parsed.ok) throw new Error(parsed.error || 'Could not save settings.');
      setNotice(mart.settingsSavedMsg);
      await loadAdminOverview();
      await onCatalogOrSettingsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save marketplace settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
        <p className="text-base font-semibold text-slate-800">{mart.signInFarmerForMart}</p>
        <button
          type="button"
          onClick={() => openAuthModal('farmer')}
          className="mt-4 min-h-[44px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
        >
          {t.signIn}
        </button>
      </div>
    );
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />;
  }

  if (!adminStatus?.isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3 text-emerald-900">
          <Lock className="h-6 w-6 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-bold">{mart.adminAccessRequiredTitle}</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {adminStatus?.adminConfigured ? mart.adminVerifyDesc : mart.adminFirstClaimDesc}
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleClaimAdmin} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="agrimart-admin-passcode"
              className="block text-sm font-semibold text-slate-800"
            >
              {mart.adminPasscodeLabel}
            </label>
            <input
              id="agrimart-admin-passcode"
              type="password"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={claiming}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{mart.adminClaimBtn}</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">{mart.adminTitle}</h2>
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(['products', 'orders', 'settings', 'ledger'] as const).map((tab) => {
            const label =
              tab === 'products'
                ? mart.adminProductsTab
                : tab === 'orders'
                ? mart.adminOrdersTab
                : tab === 'settings'
                ? mart.adminSettingsTab
                : mart.adminLedgerTab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setSubTab(tab)}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  subTab === tab
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {subTab === 'products' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewProductForm}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              <span>{mart.addProductBtn}</span>
            </button>
          </div>

          {productFormOpen && (
            <form
              onSubmit={handleSaveProduct}
              className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={catId}
                    onChange={(e) => setCatId(Number(e.target.value))}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCategoryName(c, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Product Name (English)
                  </label>
                  <input
                    type="text"
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Product Name (Kannada)
                  </label>
                  <input
                    type="text"
                    value={nameKn}
                    onChange={(e) => setNameKn(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Product Name (Hindi)
                  </label>
                  <input
                    type="text"
                    value={nameHi}
                    onChange={(e) => setNameHi(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Unit Label</label>
                  <input
                    type="text"
                    required
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={origPrice}
                    onChange={(e) => setOrigPrice(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Sale Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Max Redeemable Points (Optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={maxPoints}
                    onChange={(e) => setMaxPoints(e.target.value)}
                    className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{uploadingImage ? '...' : mart.uploadImageBtn}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
                <span className="truncate text-xs text-slate-500">{imageUrl}</span>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="min-h-[44px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {mart.saveProductBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setProductFormOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.cancelBtn}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {products.map((prod) => (
                  <tr key={prod.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {getProductName(prod, language)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{prod.categoryNameEn}</td>
                    <td className="font-numeric px-4 py-3 text-slate-900">
                      {formatInr(prod.salePriceInr)}
                    </td>
                    <td className="font-numeric px-4 py-3 text-slate-700">{prod.stockQuantity}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {prod.isActive ? 'Active' : 'Inactive'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditProductForm(prod)}
                          className="min-h-[36px] rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          {mart.editProductBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleProductActive(prod)}
                          className="min-h-[36px] rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          {prod.isActive ? mart.deactivateProductBtn : mart.reactivateProductBtn}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
              {mart.noOrdersYet}
            </p>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <p className="font-numeric text-sm font-bold text-slate-900">
                    {order.orderNumber} · {order.farmerName}
                  </p>
                  <p className="font-numeric text-xs text-slate-600">
                    {mart.totalPaidPayableLabel}: {formatInr(order.finalPayableInr)} ·{' '}
                    {mart.pointsUsedLabel}: {order.pointsRedeemed} pts
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.deliveryAddress}, {order.district}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Order status for ${order.orderNumber}`}
                    value={order.orderStatus}
                    onChange={(e) =>
                      void handleUpdateOrderStatus(
                        order.id,
                        e.target.value as AgriMartOrderStatus,
                        order.paymentStatus
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
                  >
                    {ORDER_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {mart.orderStatuses[st]}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Payment status for ${order.orderNumber}`}
                    value={order.paymentStatus}
                    onChange={(e) =>
                      void handleUpdateOrderStatus(
                        order.id,
                        order.orderStatus,
                        e.target.value as AgriMartPaymentStatus
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
                  >
                    {PAYMENT_STATUS_OPTIONS.map((pst) => (
                      <option key={pst} value={pst}>
                        {mart.paymentStatuses[pst]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'settings' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2 text-emerald-900">
            <Settings className="h-5 w-5" aria-hidden="true" />
            <h3 className="text-lg font-bold">{mart.adminSettingsTab}</h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Points Unit (e.g. 100 pts)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={pointsPerUnit}
                onChange={(e) => setPointsPerUnit(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Discount per Unit (₹)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={discountPerUnit}
                onChange={(e) => setDiscountPerUnit(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Minimum Redeemable Points
              </label>
              <input
                type="number"
                min="0"
                step="10"
                required
                value={minRedeem}
                onChange={(e) => setMinRedeem(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Discount % Per Order
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                required
                value={maxDiscountPct}
                onChange={(e) => setMaxDiscountPct(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Delivery Charge (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Free Delivery Threshold (₹)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                required
                value={freeThreshold}
                onChange={(e) => setFreeThreshold(e.target.value)}
                className="font-numeric mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
              className="h-4 w-4 accent-emerald-800"
            />
            <span>Enable Cash on Delivery (COD)</span>
          </label>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[44px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            {mart.saveSettingsBtn}
          </button>
        </form>
      )}

      {subTab === 'ledger' && (
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {rewardLedger.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-600">{mart.noWalletTransactions}</p>
          ) : (
            rewardLedger.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {tx.farmerName} · {tx.description}
                  </p>
                  <p className="font-numeric text-xs text-slate-500">
                    {tx.referenceCode} · {tx.createdAt.slice(0, 10)}
                  </p>
                </div>
                <span
                  className={`font-numeric text-sm font-bold whitespace-nowrap ${
                    tx.pointsDelta >= 0 ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  {tx.pointsDelta > 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
