import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sprout,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  AgriMartCartSummary,
  AgriMartCategory,
  AgriMartMarketplaceSettings,
  AgriMartOrder,
  AgriMartProduct,
  AgriMartWalletSummary,
  LanguageCode,
} from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AGRIMART_TRANSLATIONS } from '../../i18n/agrimartTranslations';
import { readJsonSafe } from '../../utils/api';
import { formatInr, formatIsoDate } from '../../utils/formatters';
import { AgriMartAdminPanel } from './AgriMartAdminPanel';

type AgriMartTab = 'shop' | 'cart' | 'orders' | 'wallet' | 'admin';

interface AgriMartViewProps {
  onBack: () => void;
  onDataChanged: () => void;
}

function localizedCategoryName(cat: AgriMartCategory, lang: LanguageCode): string {
  if (lang === 'kn-IN') return cat.nameKn;
  if (lang === 'hi-IN') return cat.nameHi;
  return cat.nameEn;
}

function localizedProductName(prod: AgriMartProduct, lang: LanguageCode): string {
  if (lang === 'kn-IN') return prod.nameKn;
  if (lang === 'hi-IN') return prod.nameHi;
  return prod.nameEn;
}

function localizedProductDesc(prod: AgriMartProduct, lang: LanguageCode): string {
  if (lang === 'kn-IN') return prod.descriptionKn || prod.descriptionEn;
  if (lang === 'hi-IN') return prod.descriptionHi || prod.descriptionEn;
  return prod.descriptionEn;
}

function ProductImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <Sprout className="h-10 w-10 text-emerald-700" aria-hidden="true" />
        <span className="mt-2 line-clamp-2 text-xs font-semibold text-slate-600">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover:scale-[1.02]"
    />
  );
}

export function AgriMartView({ onBack, onDataChanged }: AgriMartViewProps) {
  const { user, authFetch, openAuthModal, refreshNotifications } = useAuth();
  const { language, t } = useLanguage();
  const mart = AGRIMART_TRANSLATIONS[language];

  const [activeTab, setActiveTab] = useState<AgriMartTab>('shop');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<AgriMartProduct | null>(null);
  const [detailQuantity, setDetailQuantity] = useState(1);

  const [categories, setCategories] = useState<AgriMartCategory[]>([]);
  const [products, setProducts] = useState<AgriMartProduct[]>([]);
  const [settings, setSettings] = useState<AgriMartMarketplaceSettings | null>(null);
  const [wallet, setWallet] = useState<AgriMartWalletSummary | null>(null);
  const [cart, setCart] = useState<AgriMartCartSummary | null>(null);
  const [orders, setOrders] = useState<AgriMartOrder[]>([]);

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [justAddedProductId, setJustAddedProductId] = useState<number | null>(null);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);

  // Checkout state
  const [requestedPointsInput, setRequestedPointsInput] = useState('0');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [villageOrCity, setVillageOrCity] = useState('');
  const [district, setDistrict] = useState('');
  const [pincode, setPincode] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const checkoutKeyRef = useRef<string>('');

  // Inline cancel confirmation state (avoids window.confirm)
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<number | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);

  const isFarmer = user?.role === 'farmer';

  // Pre-fill delivery defaults from farmer profile
  useEffect(() => {
    if (!user) return;
    setRecipientName((prev) => prev || user.fullName || '');
    setRecipientPhone((prev) => prev || user.phone || '');
    setVillageOrCity((prev) => prev || user.farmerProfile?.village || '');
    setDistrict((prev) => prev || user.farmerProfile?.district || '');
  }, [user]);

  const loadPublicCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [catRes, prodRes, setRes] = await Promise.all([
        fetch('/api/agrimart/categories'),
        fetch('/api/agrimart/products'),
        fetch('/api/agrimart/settings'),
      ]);
      const [catParsed, prodParsed, setParsed] = await Promise.all([
        readJsonSafe<{ categories?: AgriMartCategory[] }>(catRes),
        readJsonSafe<{ products?: AgriMartProduct[] }>(prodRes),
        readJsonSafe<{ settings?: AgriMartMarketplaceSettings }>(setRes),
      ]);
      if (catParsed.ok && catParsed.data.categories) setCategories(catParsed.data.categories);
      if (prodParsed.ok && prodParsed.data.products) setProducts(prodParsed.data.products);
      if (setParsed.ok && setParsed.data.settings) setSettings(setParsed.data.settings);
    } catch {
      setError('Could not load AgriMart catalog.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadFarmerMartState = useCallback(
    async (pointsOverride?: number) => {
      if (!user || user.role !== 'farmer') {
        setWallet(null);
        setCart(null);
        setOrders([]);
        return;
      }
      const reqPts =
        pointsOverride !== undefined
          ? pointsOverride
          : Number.isFinite(Number(requestedPointsInput))
          ? Math.max(0, Math.floor(Number(requestedPointsInput)))
          : 0;

      try {
        const [wRes, cRes, oRes] = await Promise.all([
          authFetch('/api/agrimart/wallet'),
          authFetch(`/api/agrimart/cart?requestedPoints=${reqPts}`),
          authFetch('/api/agrimart/orders'),
        ]);
        const [wParsed, cParsed, oParsed] = await Promise.all([
          readJsonSafe<{ wallet?: AgriMartWalletSummary }>(wRes),
          readJsonSafe<{ cart?: AgriMartCartSummary }>(cRes),
          readJsonSafe<{ orders?: AgriMartOrder[] }>(oRes),
        ]);
        if (wParsed.ok && wParsed.data.wallet) setWallet(wParsed.data.wallet);
        if (cParsed.ok && cParsed.data.cart) setCart(cParsed.data.cart);
        if (oParsed.ok && oParsed.data.orders) setOrders(oParsed.data.orders);
      } catch {
        // Non-blocking refresh
      }
    },
    [authFetch, requestedPointsInput, user]
  );

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    void loadFarmerMartState();
  }, [loadFarmerMartState]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublicCatalog(), loadFarmerMartState()]);
    onDataChanged();
  }, [loadFarmerMartState, loadPublicCatalog, onDataChanged]);

  // Filter products locally for instant snappy UX while matching Kannada/Hindi/English
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((prod) => {
      if (selectedCategory !== 'all' && prod.categorySlug !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        prod.nameEn.toLowerCase().includes(q) ||
        prod.nameKn.toLowerCase().includes(q) ||
        prod.nameHi.toLowerCase().includes(q) ||
        prod.descriptionEn.toLowerCase().includes(q) ||
        prod.categoryNameEn.toLowerCase().includes(q) ||
        prod.categoryNameKn.toLowerCase().includes(q) ||
        prod.categoryNameHi.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  // Calculate preview discount for a single product card using live marketplace conversion
  const getProductDiscountPreview = useCallback(
    (prod: AgriMartProduct) => {
      const s = wallet?.settings ?? settings;
      if (!s || s.pointsPerUnit <= 0 || s.discountInrPerUnit <= 0) {
        return { examplePoints: 0, exampleDiscount: 0, effectivePrice: prod.salePriceInr };
      }
      const maxAllowedDiscount = (prod.salePriceInr * s.maxDiscountPercent) / 100;
      const maxPtsByPct = Math.floor((maxAllowedDiscount / s.discountInrPerUnit) * s.pointsPerUnit);
      const itemMaxPts =
        prod.maxRedeemablePoints !== null
          ? Math.min(maxPtsByPct, prod.maxRedeemablePoints)
          : maxPtsByPct;
      const usablePts = wallet
        ? Math.min(wallet.availablePoints, itemMaxPts)
        : itemMaxPts;
      const discount = Math.min(
        maxAllowedDiscount,
        Math.round(((usablePts / s.pointsPerUnit) * s.discountInrPerUnit) * 100) / 100
      );
      return {
        examplePoints: itemMaxPts,
        usablePoints: usablePts,
        exampleDiscount: discount,
        effectivePrice: Math.max(0, Math.round((prod.salePriceInr - discount) * 100) / 100),
      };
    },
    [settings, wallet]
  );

  const handleAddToCart = async (productId: number, quantity = 1) => {
    if (!user) {
      openAuthModal('farmer');
      return;
    }
    if (!isFarmer) {
      setError(mart.buyerNoticeForMart);
      return;
    }
    setBusyProductId(productId);
    setError(null);
    setBannerSuccess(null);
    try {
      const res = await authFetch('/api/agrimart/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity }),
      });
      const parsed = await readJsonSafe<{ cart?: AgriMartCartSummary; error?: string }>(res);
      if (!parsed.ok || !parsed.data.cart) {
        throw new Error(parsed.error || 'Could not add item to cart.');
      }
      setCart(parsed.data.cart);
      checkoutKeyRef.current = '';
      setJustAddedProductId(productId);
      window.setTimeout(() => {
        setJustAddedProductId((prev) => (prev === productId ? null : prev));
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add product to cart.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleUpdateCartQuantity = async (cartItemId: number, quantity: number) => {
    setError(null);
    try {
      const res = await authFetch(`/api/agrimart/cart/items/${cartItemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity }),
      });
      const parsed = await readJsonSafe<{ cart?: AgriMartCartSummary; error?: string }>(res);
      if (!parsed.ok || !parsed.data.cart) {
        throw new Error(parsed.error || 'Could not update cart quantity.');
      }
      checkoutKeyRef.current = '';
      const pts = Math.max(0, Math.floor(Number(requestedPointsInput) || 0));
      await loadFarmerMartState(pts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cart item.');
    }
  };

  const handleRemoveCartItem = async (cartItemId: number) => {
    setError(null);
    try {
      const res = await authFetch(`/api/agrimart/cart/items/${cartItemId}`, {
        method: 'DELETE',
      });
      const parsed = await readJsonSafe<{ cart?: AgriMartCartSummary; error?: string }>(res);
      if (!parsed.ok) throw new Error(parsed.error || 'Could not remove item.');
      checkoutKeyRef.current = '';
      const pts = Math.max(0, Math.floor(Number(requestedPointsInput) || 0));
      await loadFarmerMartState(pts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove item.');
    }
  };

  const handlePointsChange = async (nextVal: string) => {
    setRequestedPointsInput(nextVal);
    checkoutKeyRef.current = '';
    const parsedNum = nextVal.trim() === '' ? 0 : Number(nextVal);
    if (!Number.isFinite(parsedNum) || parsedNum < 0) return;
    try {
      const res = await authFetch('/api/agrimart/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestedPoints: parsedNum }),
      });
      const parsed = await readJsonSafe<{ cart?: AgriMartCartSummary }>(res);
      if (parsed.ok && parsed.data.cart) {
        setCart(parsed.data.cart);
      }
    } catch {
      // Non-blocking live quote preview
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!cart || cart.items.length === 0) return;
    setPlacingOrder(true);
    setError(null);
    setBannerSuccess(null);

    if (!checkoutKeyRef.current) {
      checkoutKeyRef.current = `mart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const requestedPoints = Math.max(0, Math.floor(Number(requestedPointsInput) || 0));
    const paymentMethod =
      cart.quote.finalPayableInr === 0 && !cart.quote.validationError ? 'points_only' : 'cod';

    try {
      const res = await authFetch('/api/agrimart/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedPoints,
          paymentMethod,
          recipientName,
          recipientPhone,
          deliveryAddress,
          villageOrCity,
          district,
          pincode,
          notes: orderNotes,
          idempotencyKey: checkoutKeyRef.current,
        }),
      });
      const parsed = await readJsonSafe<{
        order?: AgriMartOrder;
        wallet?: AgriMartWalletSummary;
        cart?: AgriMartCartSummary;
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data.order) {
        throw new Error(parsed.error || 'Order confirmation failed.');
      }
      checkoutKeyRef.current = '';
      setRequestedPointsInput('0');
      if (parsed.data.wallet) setWallet(parsed.data.wallet);
      if (parsed.data.cart) setCart(parsed.data.cart);
      setBannerSuccess(`${mart.orderSuccessBanner} (${parsed.data.order.orderNumber})`);
      await refreshAll();
      await refreshNotifications();
      setActiveTab('orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    setCancellingOrderId(orderId);
    setError(null);
    setBannerSuccess(null);
    try {
      const res = await authFetch(`/api/agrimart/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelled by farmer' }),
      });
      const parsed = await readJsonSafe<{ order?: AgriMartOrder; wallet?: AgriMartWalletSummary; error?: string }>(
        res
      );
      if (!parsed.ok) throw new Error(parsed.error || 'Could not cancel order.');
      setConfirmCancelOrderId(null);
      setBannerSuccess(mart.orderCancelledSuccess);
      await refreshAll();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel order.');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const activeSettings = wallet?.settings ?? settings;
  const cartTotalCount = cart?.totalQuantity ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Return & Brand Bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{t.backHome}</span>
          </button>

          {/* Compact Wallet Indicator */}
          {isFarmer && wallet && (
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
            >
              <Award className="h-4 w-4 text-emerald-800" aria-hidden="true" />
              <span className="font-numeric">{wallet.availablePoints}</span>
              <span>pts</span>
              <span aria-hidden="true">·</span>
              <span className="font-numeric text-emerald-800">
                {formatInr(wallet.equivalentDiscountInr)}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
              {mart.brandTitle}
            </h1>
            <p className="mt-1 text-base font-medium text-emerald-800">{mart.tagline}</p>
          </div>

          {/* Segmented Marketplace Navigation */}
          <nav
            aria-label="AgriMart navigation"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('shop');
                setSelectedProduct(null);
              }}
              className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'shop'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mart.tabShop}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'orders'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>{mart.tabOrders}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'wallet'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>{mart.tabWallet}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('cart')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'cart'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span>{mart.tabCart}</span>
              <span className="font-numeric">({cartTotalCount})</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                  activeTab === 'admin'
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>{mart.tabAdmin}</span>
              </button>
            )}
          </nav>
        </div>

        {/* Search Input in Header when browsing Shop */}
        {activeTab === 'shop' && !selectedProduct && (
          <div className="relative mt-1 max-w-xl">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={mart.searchPlaceholder}
              aria-label={mart.searchPlaceholder}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Feedback Alerts */}
      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      )}
      {bannerSuccess && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950">
          {bannerSuccess}
        </div>
      )}

      {/* SHOP TAB */}
      {activeTab === 'shop' && (
        <div className="mt-6 space-y-8">
          {selectedProduct ? (
            /* Product Detail View (Contiguous Purchase Module) */
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedProduct(null);
                  setDetailQuantity(1);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{mart.backToShop}</span>
              </button>

              <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
                <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <ProductImage
                    src={selectedProduct.imageUrl}
                    alt={localizedProductName(selectedProduct, language)}
                  />
                </div>

                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                    <span>
                      {language === 'kn-IN'
                        ? selectedProduct.categoryNameKn
                        : language === 'hi-IN'
                        ? selectedProduct.categoryNameHi
                        : selectedProduct.categoryNameEn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedProduct.unitLabel}</span>
                    {selectedProduct.rating !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                          <span className="font-numeric">{selectedProduct.rating.toFixed(1)}</span>
                        </span>
                      </>
                    )}
                    {selectedProduct.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{mart.demoItemLabel}</span>
                      </>
                    )}
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {localizedProductName(selectedProduct, language)}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {localizedProductDesc(selectedProduct, language)}
                    </p>
                  </div>

                  {/* Pricing & Discount Preview */}
                  {(() => {
                    const preview = getProductDiscountPreview(selectedProduct);
                    return (
                      <div className="space-y-2 border-y border-slate-100 py-4">
                        <div className="flex items-baseline gap-3">
                          <span className="font-numeric text-3xl font-bold text-slate-900">
                            {formatInr(selectedProduct.salePriceInr)}
                          </span>
                          {selectedProduct.originalPriceInr > selectedProduct.salePriceInr && (
                            <span className="font-numeric text-sm text-slate-400 line-through">
                              {mart.mrpLabel} {formatInr(selectedProduct.originalPriceInr)}
                            </span>
                          )}
                        </div>
                        {activeSettings && (
                          <p className="text-sm text-emerald-800">
                            {mart.pointsPreviewTitle}:{' '}
                            <span className="font-numeric font-bold">
                              {preview.examplePoints} pts
                            </span>{' '}
                            →{' '}
                            <span className="font-numeric font-bold">
                              {formatInr(
                                Math.round(
                                  ((preview.examplePoints / activeSettings.pointsPerUnit) *
                                    activeSettings.discountInrPerUnit) *
                                    100
                                ) / 100
                              )}
                            </span>{' '}
                            ({activeSettings.pointsPerUnit} pts ={' '}
                            {formatInr(activeSettings.discountInrPerUnit)})
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <p className="text-sm font-semibold text-slate-700">
                    {selectedProduct.stockQuantity > 0
                      ? `${mart.inStockLabel} (${selectedProduct.stockQuantity} ${mart.onlyLeftLabel})`
                      : mart.outOfStockLabel}
                  </p>

                  {/* Quantity & Add to Cart */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded-xl border border-slate-300">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={detailQuantity <= 1}
                        onClick={() => setDetailQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-11 w-11 items-center justify-center text-slate-700 disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-numeric w-10 text-center text-sm font-bold">
                        {detailQuantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={detailQuantity >= selectedProduct.stockQuantity}
                        onClick={() =>
                          setDetailQuantity((q) =>
                            Math.min(selectedProduct.stockQuantity, q + 1)
                          )
                        }
                        className="flex h-11 w-11 items-center justify-center text-slate-700 disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={
                        selectedProduct.stockQuantity <= 0 ||
                        busyProductId === selectedProduct.id
                      }
                      onClick={() => void handleAddToCart(selectedProduct.id, detailQuantity)}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                    >
                      {justAddedProductId === selectedProduct.id ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>{mart.addedToCartFeedback}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                          <span>{mart.addToCartBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Rewards Summary Strip on AgriMart Home */}
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6">
                {isFarmer && wallet ? (
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800">
                        {mart.walletTitle}
                      </p>
                      <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <span className="font-numeric text-3xl font-bold text-emerald-950">
                          {wallet.availablePoints} pts
                        </span>
                        <span className="font-numeric text-base font-semibold text-emerald-800">
                          = {formatInr(wallet.equivalentDiscountInr)} {mart.equivalentValueLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {mart.conversionRuleLabel}: {wallet.settings.pointsPerUnit} pts ={' '}
                        {formatInr(wallet.settings.discountInrPerUnit)} · Min{' '}
                        {wallet.settings.minRedeemPoints} pts · Max{' '}
                        {wallet.settings.maxDiscountPercent}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('wallet')}
                      className="min-h-[44px] self-start rounded-xl border border-emerald-300 bg-white px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-50 sm:self-center"
                    >
                      {mart.recentWalletLedgerTitle}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {user ? mart.buyerNoticeForMart : mart.signInFarmerForMart}
                      </p>
                      {activeSettings && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {mart.conversionRuleLabel}: {activeSettings.pointsPerUnit} pts ={' '}
                          {formatInr(activeSettings.discountInrPerUnit)}
                        </p>
                      )}
                    </div>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => openAuthModal('farmer')}
                        className="min-h-[44px] self-start rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
                      >
                        {t.signIn}
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Category Filter Cards (All 8 categories + All) */}
              <section aria-label={mart.categoriesHeading}>
                <h2 className="text-base font-bold text-slate-900">{mart.categoriesHeading}</h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors sm:text-sm ${
                      selectedCategory === 'all'
                        ? 'border-emerald-800 bg-emerald-800 text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    <span className="truncate">{mart.allCategories}</span>
                    <span className="font-numeric ml-2 shrink-0 opacity-80">
                      {products.length}
                    </span>
                  </button>

                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors sm:text-sm ${
                        selectedCategory === cat.slug
                          ? 'border-emerald-800 bg-emerald-800 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400'
                      }`}
                    >
                      <span className="truncate">{localizedCategoryName(cat, language)}</span>
                      <span className="font-numeric ml-2 shrink-0 opacity-80">
                        {cat.productCount ?? 0}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Product Grid */}
              <section aria-label={mart.productsHeading}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{mart.productsHeading}</h2>
                  <p className="text-xs text-slate-500">{mart.demoCatalogNotice}</p>
                </div>

                {loadingCatalog ? (
                  <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-100" />
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
                    <p className="text-sm font-semibold text-slate-700">{t.noMatchingCrops}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearchQuery('');
                      }}
                      className="mt-3 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800"
                    >
                      {mart.allCategories}
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredProducts.map((prod) => {
                      const preview = getProductDiscountPreview(prod);
                      const title = localizedProductName(prod, language);
                      const catLabel =
                        language === 'kn-IN'
                          ? prod.categoryNameKn
                          : language === 'hi-IN'
                          ? prod.categoryNameHi
                          : prod.categoryNameEn;
                      const outOfStock = prod.stockQuantity <= 0;

                      return (
                        <article
                          key={prod.id}
                          className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <div>
                            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-50">
                              <ProductImage src={prod.imageUrl} alt={title} />
                            </div>

                            <div className="p-5">
                              {/* Unboxed metadata row */}
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span>{catLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span>{prod.unitLabel}</span>
                                {prod.rating !== null && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-0.5 text-amber-700">
                                      <Star
                                        className="h-3.5 w-3.5 fill-amber-500 text-amber-500"
                                        aria-hidden="true"
                                      />
                                      <span className="font-numeric">{prod.rating.toFixed(1)}</span>
                                    </span>
                                  </>
                                )}
                              </div>

                              <h3 className="mt-1.5 text-base font-bold text-slate-900">
                                {title}
                              </h3>

                              {/* Price & Reward Savings */}
                              <div className="mt-3 flex items-baseline gap-2.5">
                                <span className="font-numeric text-xl font-bold text-slate-900">
                                  {formatInr(prod.salePriceInr)}
                                </span>
                                {prod.originalPriceInr > prod.salePriceInr && (
                                  <span className="font-numeric text-xs text-slate-400 line-through">
                                    {formatInr(prod.originalPriceInr)}
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 text-xs font-semibold text-emerald-800">
                                {mart.saveUpToPoints}{' '}
                                <span className="font-numeric">{preview.examplePoints} pts</span>
                                {prod.isDemo ? ` · ${mart.demoItemLabel}` : ''}
                              </p>

                              <p
                                className={`mt-1.5 text-xs font-semibold ${
                                  outOfStock ? 'text-red-700' : 'text-slate-600'
                                }`}
                              >
                                {outOfStock
                                  ? mart.outOfStockLabel
                                  : `${mart.inStockLabel} (${prod.stockQuantity} ${mart.onlyLeftLabel})`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 border-t border-slate-100 p-4">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProduct(prod);
                                setDetailQuantity(1);
                              }}
                              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                            >
                              {mart.viewDetailsBtn}
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock || busyProductId === prod.id}
                              onClick={() => void handleAddToCart(prod.id, 1)}
                              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50 whitespace-nowrap"
                            >
                              {justAddedProductId === prod.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{mart.addedToCartFeedback}</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{mart.addToCartBtn}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* REWARDS WALLET TAB */}
      {activeTab === 'wallet' && (
        <div className="mt-6 space-y-6">
          {!user || !isFarmer ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">
                {user ? mart.buyerNoticeForMart : mart.signInFarmerForMart}
              </p>
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('farmer')}
                  className="mt-4 min-h-[44px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
                >
                  {t.signIn}
                </button>
              )}
            </div>
          ) : !wallet ? (
            <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-emerald-800 p-5 text-white">
                  <p className="text-xs font-semibold text-emerald-100">
                    {mart.availablePointsLabel}
                  </p>
                  <p className="font-numeric mt-1 text-3xl font-bold">{wallet.availablePoints}</p>
                  <p className="font-numeric mt-1 text-xs text-emerald-100">
                    {mart.equivalentValueLabel}: {formatInr(wallet.equivalentDiscountInr)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-semibold text-slate-500">{mart.earnedPointsLabel}</p>
                  <p className="font-numeric mt-1 text-3xl font-bold text-slate-900">
                    +{wallet.totalEarnedPoints}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-semibold text-slate-500">
                    {mart.redeemedPointsLabel}
                  </p>
                  <p className="font-numeric mt-1 text-3xl font-bold text-slate-900">
                    {wallet.totalRedeemedPoints}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-semibold text-slate-500">
                    {mart.refundedPointsLabel}
                  </p>
                  <p className="font-numeric mt-1 text-3xl font-bold text-slate-900">
                    +{wallet.totalRefundedPoints}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
                <span className="font-bold text-slate-900">{mart.conversionRuleLabel}: </span>
                <span className="font-numeric">
                  {wallet.settings.pointsPerUnit} pts ={' '}
                  {formatInr(wallet.settings.discountInrPerUnit)}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-bold text-slate-900">{mart.redemptionLimitsLabel}: </span>
                <span className="font-numeric">
                  Min {wallet.settings.minRedeemPoints} pts · Max{' '}
                  {wallet.settings.maxDiscountPercent}% discount/order
                </span>
              </div>

              <section>
                <h2 className="text-lg font-bold text-slate-900">{mart.recentWalletLedgerTitle}</h2>
                {wallet.transactions.length === 0 ? (
                  <p className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                    {mart.noWalletTransactions}
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                    {wallet.transactions.map((tx) => (
                      <li
                        key={tx.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                          <p className="font-numeric text-xs text-slate-500">
                            {mart.entryTypes[tx.entryType]} · {tx.referenceCode} ·{' '}
                            {formatIsoDate(tx.createdAt.slice(0, 10), language)}
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`font-numeric text-base font-bold ${
                              tx.pointsDelta >= 0 ? 'text-emerald-800' : 'text-amber-800'
                            }`}
                          >
                            {tx.pointsDelta > 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                          </span>
                          {tx.discountInr > 0 && (
                            <p className="font-numeric text-xs text-slate-500">
                              {formatInr(tx.discountInr)}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* CART & CHECKOUT TAB */}
      {activeTab === 'cart' && (
        <div className="mt-6">
          {!user || !isFarmer ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">
                {user ? mart.buyerNoticeForMart : mart.signInFarmerForMart}
              </p>
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('farmer')}
                  className="mt-4 min-h-[44px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
                >
                  {t.signIn}
                </button>
              )}
            </div>
          ) : !cart || cart.items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold text-slate-900">{mart.emptyCartTitle}</h2>
              <p className="mt-1 text-sm text-slate-600">{mart.emptyCartDesc}</p>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="mt-5 min-h-[44px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900"
              >
                {mart.browseProductsBtn}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Cart Line Items */}
              <div className="space-y-4 lg:col-span-7">
                <h2 className="text-xl font-bold text-slate-900">{mart.cartTitle}</h2>
                <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                  {cart.items.map((item) => {
                    const name = localizedProductName(item.product, language);
                    return (
                      <div key={item.id} className="flex flex-wrap items-center gap-4 p-4">
                        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-50">
                          <ProductImage src={item.product.imageUrl} alt={name} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900">{name}</p>
                          <p className="font-numeric text-xs text-slate-500">
                            {formatInr(item.product.salePriceInr)} · {item.product.unitLabel}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-xl border border-slate-300">
                            <button
                              type="button"
                              aria-label={`Decrease ${name}`}
                              onClick={() =>
                                void handleUpdateCartQuantity(item.id, item.quantity - 1)
                              }
                              className="flex h-10 w-10 items-center justify-center text-slate-700"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="font-numeric w-8 text-center text-sm font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${name}`}
                              disabled={item.quantity >= item.product.stockQuantity}
                              onClick={() =>
                                void handleUpdateCartQuantity(item.id, item.quantity + 1)
                              }
                              className="flex h-10 w-10 items-center justify-center text-slate-700 disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>

                          <p className="font-numeric w-20 text-right text-sm font-bold text-slate-900">
                            {formatInr(item.lineSubtotalInr)}
                          </p>

                          <button
                            type="button"
                            aria-label={`Remove ${name}`}
                            onClick={() => void handleRemoveCartItem(item.id)}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Redemption & Delivery Checkout Form */}
              <form
                onSubmit={handlePlaceOrder}
                className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5"
              >
                {/* Points Redemption Selector */}
                <div className="space-y-2.5 rounded-xl bg-emerald-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="agrimart-redeem-points"
                      className="text-sm font-bold text-emerald-950"
                    >
                      {mart.redeemPointsLabel}
                    </label>
                    <span className="font-numeric text-xs font-semibold text-emerald-800">
                      {cart.quote.availablePoints} pts
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="agrimart-redeem-points"
                      type="number"
                      min="0"
                      step="10"
                      max={cart.quote.availablePoints}
                      value={requestedPointsInput}
                      onChange={(e) => void handlePointsChange(e.target.value)}
                      className="font-numeric min-h-[44px] flex-1 rounded-xl border border-emerald-300 bg-white px-3 text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void handlePointsChange(String(cart.quote.maxRedeemablePointsForCart))
                      }
                      className="min-h-[44px] rounded-xl border border-emerald-700 bg-white px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-50 whitespace-nowrap"
                    >
                      {mart.applyMaxPointsBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePointsChange('0')}
                      className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                    >
                      {mart.clearPointsBtn}
                    </button>
                  </div>

                  <p className="font-numeric text-xs text-slate-600">
                    Min: {cart.quote.minRedeemPoints} pts · Max for cart:{' '}
                    {cart.quote.maxRedeemablePointsForCart} pts
                  </p>

                  {cart.quote.validationError && (
                    <p role="alert" className="text-xs font-semibold text-red-700">
                      {cart.quote.validationError}
                    </p>
                  )}
                </div>

                {/* Price Breakdown */}
                <dl className="space-y-2 border-b border-slate-200 pb-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">{mart.subtotalLabel}</dt>
                    <dd className="font-numeric font-semibold text-slate-900">
                      {formatInr(cart.quote.subtotalInr)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">{mart.deliveryChargesLabel}</dt>
                    <dd className="font-numeric font-semibold text-slate-900">
                      {cart.quote.deliveryChargesInr === 0
                        ? mart.freeDeliveryLabel
                        : formatInr(cart.quote.deliveryChargesInr)}
                    </dd>
                  </div>
                  {cart.quote.deliveryChargesInr > 0 && (
                    <p className="font-numeric text-xs text-slate-500">
                      {mart.freeDeliveryThresholdNote}{' '}
                      {formatInr(cart.quote.freeDeliveryThresholdInr)}
                    </p>
                  )}
                  <div className="flex justify-between text-emerald-800">
                    <dt>{mart.rewardDiscountLabel}</dt>
                    <dd className="font-numeric font-bold">
                      -{formatInr(cart.quote.rewardDiscountInr)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                    <dt>{mart.finalPayableLabel}</dt>
                    <dd className="font-numeric">{formatInr(cart.quote.finalPayableInr)}</dd>
                  </div>
                </dl>

                {/* Delivery Address */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">{mart.deliveryDetailsTitle}</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder={mart.recipientNameLabel}
                      aria-label={mart.recipientNameLabel}
                      className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder={mart.recipientPhoneLabel}
                      aria-label={mart.recipientPhoneLabel}
                      className="font-numeric min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={mart.deliveryAddressLabel}
                    aria-label={mart.deliveryAddressLabel}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={villageOrCity}
                      onChange={(e) => setVillageOrCity(e.target.value)}
                      placeholder={mart.villageOrCityLabel}
                      aria-label={mart.villageOrCityLabel}
                      className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder={mart.districtLabel}
                      aria-label={mart.districtLabel}
                      className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder={mart.pincodeLabel}
                      aria-label={mart.pincodeLabel}
                      className="font-numeric min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder={mart.orderNotesLabel}
                    aria-label={mart.orderNotesLabel}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>

                {/* Payment Summary */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">
                    {mart.paymentMethodLabel}:{' '}
                    {cart.quote.finalPayableInr === 0
                      ? mart.paymentMethods.points_only
                      : mart.paymentMethods.cod}
                  </p>
                  <p className="mt-1">{mart.paymentGatewayNotice}</p>
                </div>

                <button
                  type="submit"
                  disabled={placingOrder || Boolean(cart.quote.validationError)}
                  className="min-h-[48px] w-full rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {placingOrder ? mart.placingOrderBtn : mart.confirmOrderBtn}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* MY ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="mt-6 space-y-5">
          <h2 className="text-xl font-bold text-slate-900">{mart.ordersTitle}</h2>

          {!user || !isFarmer ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">
                {user ? mart.buyerNoticeForMart : mart.signInFarmerForMart}
              </p>
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('farmer')}
                  className="mt-4 min-h-[44px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
                >
                  {t.signIn}
                </button>
              )}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">{mart.noOrdersYet}</p>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="mt-4 min-h-[44px] rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white"
              >
                {mart.browseProductsBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const canCancel = ['pending', 'confirmed'].includes(order.orderStatus);
                return (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <p className="font-numeric text-base font-bold text-slate-900">
                          {order.orderNumber}
                        </p>
                        <p className="font-numeric mt-0.5 text-xs text-slate-500">
                          {mart.orderDateLabel}:{' '}
                          {formatIsoDate(order.createdAt.slice(0, 10), language)} ·{' '}
                          {mart.orderStatusLabel}:{' '}
                          <span className="font-semibold text-emerald-900">
                            {mart.orderStatuses[order.orderStatus]}
                          </span>{' '}
                          · {mart.paymentStatusLabel}:{' '}
                          <span className="font-semibold text-slate-800">
                            {mart.paymentStatuses[order.paymentStatus]}
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-numeric text-lg font-bold text-slate-900">
                          {formatInr(order.finalPayableInr)}
                        </p>
                        {order.pointsRedeemed > 0 && (
                          <p className="font-numeric text-xs font-semibold text-emerald-800">
                            {mart.pointsUsedLabel}: {order.pointsRedeemed} pts (-
                            {formatInr(order.rewardDiscountInr)})
                          </p>
                        )}
                      </div>
                    </div>

                    <ul className="mt-4 divide-y divide-slate-100">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span className="font-medium text-slate-800">
                            {language === 'kn-IN'
                              ? item.productNameKn
                              : language === 'hi-IN'
                              ? item.productNameHi
                              : item.productNameEn}{' '}
                            × <span className="font-numeric">{item.quantity}</span>
                          </span>
                          <span className="font-numeric font-semibold text-slate-900">
                            {formatInr(item.lineTotalInr)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
                      <div>
                        <span className="font-semibold text-slate-800">
                          {mart.deliveryToLabel}:{' '}
                        </span>
                        {order.recipientName} ({order.recipientPhone}) — {order.deliveryAddress}
                        {order.villageOrCity ? `, ${order.villageOrCity}` : ''}
                        {order.district ? `, ${order.district}` : ''}
                      </div>

                      {canCancel && (
                        <div>
                          {confirmCancelOrderId === order.id ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-red-800">
                                {mart.confirmCancelPrompt}
                              </span>
                              <button
                                type="button"
                                disabled={cancellingOrderId === order.id}
                                onClick={() => void handleCancelOrder(order.id)}
                                className="min-h-[38px] rounded-xl bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-700"
                              >
                                {mart.cancelOrderBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelOrderId(null)}
                                className="min-h-[38px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700"
                              >
                                {t.cancelBtn}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelOrderId(order.id)}
                              className="min-h-[40px] rounded-xl border border-red-200 px-4 text-xs font-bold text-red-800 hover:bg-red-50"
                            >
                              {mart.cancelOrderBtn}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADMIN TAB */}
      {activeTab === 'admin' && (
        <div className="mt-6">
          <AgriMartAdminPanel onCatalogOrSettingsChanged={refreshAll} />
        </div>
      )}
    </div>
  );
}
