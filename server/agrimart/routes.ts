import express from 'express';
import type multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AgriMartOrderStatus,
  AgriMartPaymentMethod,
  AgriMartPaymentStatus,
} from '../../shared/types.ts';
import type { AuthenticatedRequest } from '../auth/middleware.ts';
import { getAuthUserById } from '../db/repositories/users.ts';
import {
  addToCart,
  adminCreateProduct,
  adminListAllOrders,
  adminListRecentRewardTransactions,
  adminUpdateMarketplaceSettings,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  cancelOrderByFarmer,
  claimOrVerifyAdminAccess,
  getAgriMartAdminStatus,
  getAgriMartWalletSummary,
  getCartSummary,
  getMarketplaceSettings,
  getOrderById,
  getProductById,
  listCategories,
  listOrdersForUser,
  listProducts,
  placeAgriMartOrder,
  removeCartItem,
  updateCartItemQuantity,
} from './repository.ts';

function parsePositiveInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

const VALID_ORDER_STATUSES: AgriMartOrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const VALID_PAYMENT_STATUSES: AgriMartPaymentStatus[] = ['pending', 'paid', 'refunded'];

export function createAgriMartRouter(
  db: DatabaseSync,
  auth: {
    requireAuth: express.RequestHandler;
    requireRole: (role: 'farmer' | 'buyer') => express.RequestHandler;
    requireAdmin: express.RequestHandler;
  },
  productImageUpload: multer.Multer
): express.Router {
  const router = express.Router();

  // --- Public / Storefront Catalog Endpoints ---
  router.get('/categories', (_req, res) => {
    try {
      res.json({ categories: listCategories(db) });
    } catch (error) {
      console.error('[CropConnect AgriMart] Categories error:', error);
      res.status(500).json({ error: 'Failed to load AgriMart categories.' });
    }
  });

  router.get('/products', (req, res) => {
    try {
      const categorySlug =
        typeof req.query.category === 'string' ? req.query.category.slice(0, 60) : undefined;
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
      const inStockOnly = req.query.inStockOnly === 'true';
      const products = listProducts(db, { categorySlug, query, inStockOnly });
      res.json({ products, count: products.length });
    } catch (error) {
      console.error('[CropConnect AgriMart] Products error:', error);
      res.status(500).json({ error: 'Failed to load AgriMart products.' });
    }
  });

  router.get('/products/:id', (req, res) => {
    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const product = getProductById(db, productId);
    if (!product) {
      res.status(404).json({ error: 'AgriMart product not found.' });
      return;
    }
    res.json({ product, settings: getMarketplaceSettings(db) });
  });

  router.get('/settings', (_req, res) => {
    res.json({ settings: getMarketplaceSettings(db) });
  });

  // --- Authenticated Farmer Wallet, Cart, Checkout & Orders ---
  router.get('/wallet', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const wallet = getAgriMartWalletSummary(db, req.authUser!.id);
      res.json({ wallet });
    } catch (error) {
      console.error('[CropConnect AgriMart] Wallet error:', error);
      res.status(500).json({ error: 'Failed to load AgriMart rewards wallet.' });
    }
  });

  router.get('/cart', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const requestedPoints =
        req.query.requestedPoints !== undefined ? Number(req.query.requestedPoints) : 0;
      const cart = getCartSummary(
        db,
        req.authUser!.id,
        Number.isFinite(requestedPoints) ? requestedPoints : 0
      );
      res.json({ cart });
    } catch (error) {
      console.error('[CropConnect AgriMart] Cart error:', error);
      res.status(500).json({ error: 'Failed to load AgriMart cart.' });
    }
  });

  router.post('/cart/items', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const productId = parsePositiveInt(req.body?.productId);
      const quantity = Number(req.body?.quantity ?? 1);
      if (!productId) {
        res.status(400).json({ error: 'Valid productId is required.' });
        return;
      }
      const cart = addToCart(db, req.authUser!.id, productId, quantity);
      res.status(201).json({ cart });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not add item to cart.',
      });
    }
  });

  router.patch(
    '/cart/items/:itemId',
    auth.requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const itemId = parsePositiveInt(req.params.itemId);
        if (!itemId) {
          res.status(400).json({ error: 'Invalid cart item ID.' });
          return;
        }
        const quantity = Number(req.body?.quantity);
        const cart = updateCartItemQuantity(db, req.authUser!.id, itemId, quantity);
        res.json({ cart });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not update cart item.',
        });
      }
    }
  );

  router.delete(
    '/cart/items/:itemId',
    auth.requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const itemId = parsePositiveInt(req.params.itemId);
        if (!itemId) {
          res.status(400).json({ error: 'Invalid cart item ID.' });
          return;
        }
        const cart = removeCartItem(db, req.authUser!.id, itemId);
        res.json({ cart });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not remove item from cart.',
        });
      }
    }
  );

  router.post('/checkout/quote', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const requestedPoints = Number(req.body?.requestedPoints ?? 0);
      const cart = getCartSummary(db, req.authUser!.id, requestedPoints);
      res.json({ cart });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not compute checkout quote.',
      });
    }
  });

  router.post('/orders', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const paymentMethod: AgriMartPaymentMethod =
        body.paymentMethod === 'points_only' ? 'points_only' : 'cod';
      const order = placeAgriMartOrder(db, {
        userId: req.authUser!.id,
        requestedPoints: Number(body.requestedPoints ?? 0),
        paymentMethod,
        recipientName: String(body.recipientName ?? req.authUser!.fullName ?? ''),
        recipientPhone: String(body.recipientPhone ?? req.authUser!.phone ?? ''),
        deliveryAddress: String(body.deliveryAddress ?? ''),
        villageOrCity: typeof body.villageOrCity === 'string' ? body.villageOrCity : '',
        district: typeof body.district === 'string' ? body.district : '',
        pincode: typeof body.pincode === 'string' ? body.pincode : '',
        notes: typeof body.notes === 'string' ? body.notes : '',
        idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined,
      });
      const wallet = getAgriMartWalletSummary(db, req.authUser!.id);
      const cart = getCartSummary(db, req.authUser!.id, 0);
      res.status(201).json({ order, wallet, cart });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not confirm AgriMart order.',
      });
    }
  });

  router.get('/orders', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const orders = listOrdersForUser(db, req.authUser!.id);
      res.json({ orders });
    } catch (error) {
      console.error('[CropConnect AgriMart] Orders list error:', error);
      res.status(500).json({ error: 'Failed to load your AgriMart orders.' });
    }
  });

  router.get('/orders/:id', auth.requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    const orderId = parsePositiveInt(req.params.id);
    if (!orderId) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const order = getOrderById(db, orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.userId !== req.authUser!.id && !req.authUser!.isAdmin) {
      res.status(403).json({ error: 'You are not authorized to view this order.' });
      return;
    }
    res.json({ order });
  });

  router.post(
    '/orders/:id/cancel',
    auth.requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const orderId = parsePositiveInt(req.params.id);
        if (!orderId) {
          res.status(400).json({ error: 'Invalid order ID.' });
          return;
        }
        const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
        const order = cancelOrderByFarmer(db, req.authUser!.id, orderId, reason);
        const wallet = getAgriMartWalletSummary(db, req.authUser!.id);
        res.json({ order, wallet });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Could not cancel order.';
        res.status(msg.includes('not authorized') ? 403 : 400).json({ error: msg });
      }
    }
  );

  // --- Admin Authorization & Management ---
  router.get('/admin/status', auth.requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      status: getAgriMartAdminStatus(db, Boolean(req.authUser?.isAdmin)),
    });
  });

  router.post('/admin/claim', auth.requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const passcode = String(req.body?.passcode ?? '');
      const result = claimOrVerifyAdminAccess(db, req.authUser!.id, passcode);
      const user = getAuthUserById(db, req.authUser!.id);
      res.json({
        ...result,
        user,
        status: getAgriMartAdminStatus(db, Boolean(user?.isAdmin)),
      });
    } catch (error) {
      res.status(403).json({
        error: error instanceof Error ? error.message : 'Administrator verification failed.',
      });
    }
  });

  router.get('/admin/overview', auth.requireAdmin, (_req, res) => {
    try {
      res.json({
        categories: listCategories(db, { includeInactive: true }),
        products: listProducts(db, { includeInactive: true }),
        orders: adminListAllOrders(db),
        settings: getMarketplaceSettings(db),
        rewardTransactions: adminListRecentRewardTransactions(db, 50),
      });
    } catch (error) {
      console.error('[CropConnect AgriMart] Admin overview error:', error);
      res.status(500).json({ error: 'Failed to load AgriMart admin data.' });
    }
  });

  router.post('/admin/upload-image', auth.requireAdmin, (req, res) => {
    productImageUpload.single('photo')(req, res, (err) => {
      if (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Product image upload failed.',
        });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select an image file.' });
        return;
      }
      res.status(201).json({
        imageUrl: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        fileSizeBytes: req.file.size,
      });
    });
  });

  router.post('/admin/products', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const product = adminCreateProduct(db, req.authUser!.id, {
        categoryId: Number(body.categoryId),
        nameEn: String(body.nameEn ?? ''),
        nameKn: typeof body.nameKn === 'string' ? body.nameKn : undefined,
        nameHi: typeof body.nameHi === 'string' ? body.nameHi : undefined,
        descriptionEn: typeof body.descriptionEn === 'string' ? body.descriptionEn : undefined,
        descriptionKn: typeof body.descriptionKn === 'string' ? body.descriptionKn : undefined,
        descriptionHi: typeof body.descriptionHi === 'string' ? body.descriptionHi : undefined,
        unitLabel: String(body.unitLabel ?? '1 unit'),
        originalPriceInr: Number(body.originalPriceInr),
        salePriceInr: Number(body.salePriceInr),
        maxRedeemablePoints:
          body.maxRedeemablePoints !== undefined &&
          body.maxRedeemablePoints !== null &&
          body.maxRedeemablePoints !== ''
            ? Number(body.maxRedeemablePoints)
            : null,
        stockQuantity: Number(body.stockQuantity),
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
        isDemo: Boolean(body.isDemo),
      });
      res.status(201).json({ product });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not create product.',
      });
    }
  });

  router.patch('/admin/products/:id', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const productId = parsePositiveInt(req.params.id);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const body = req.body ?? {};
      const product = adminUpdateProduct(db, req.authUser!.id, productId, {
        categoryId: body.categoryId !== undefined ? Number(body.categoryId) : undefined,
        nameEn: typeof body.nameEn === 'string' ? body.nameEn : undefined,
        nameKn: typeof body.nameKn === 'string' ? body.nameKn : undefined,
        nameHi: typeof body.nameHi === 'string' ? body.nameHi : undefined,
        descriptionEn: typeof body.descriptionEn === 'string' ? body.descriptionEn : undefined,
        unitLabel: typeof body.unitLabel === 'string' ? body.unitLabel : undefined,
        originalPriceInr:
          body.originalPriceInr !== undefined ? Number(body.originalPriceInr) : undefined,
        salePriceInr: body.salePriceInr !== undefined ? Number(body.salePriceInr) : undefined,
        maxRedeemablePoints:
          body.maxRedeemablePoints !== undefined
            ? body.maxRedeemablePoints === '' || body.maxRedeemablePoints === null
              ? null
              : Number(body.maxRedeemablePoints)
            : undefined,
        stockQuantity:
          body.stockQuantity !== undefined ? Number(body.stockQuantity) : undefined,
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      });
      res.json({ product });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update product.',
      });
    }
  });

  router.delete('/admin/products/:id', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const productId = parsePositiveInt(req.params.id);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const product = adminUpdateProduct(db, req.authUser!.id, productId, { isActive: false });
      res.json({ product });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not deactivate product.',
      });
    }
  });

  router.patch('/admin/settings', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const settings = adminUpdateMarketplaceSettings(db, req.authUser!.id, {
        pointsPerUnit: Number(body.pointsPerUnit),
        discountInrPerUnit: Number(body.discountInrPerUnit),
        minRedeemPoints: Number(body.minRedeemPoints),
        maxDiscountPercent: Number(body.maxDiscountPercent),
        deliveryChargeInr: Number(body.deliveryChargeInr),
        freeDeliveryThresholdInr: Number(body.freeDeliveryThresholdInr),
        codEnabled: Boolean(body.codEnabled),
      });
      res.json({ settings });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update AgriMart settings.',
      });
    }
  });

  router.patch('/admin/orders/:id/status', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const orderId = parsePositiveInt(req.params.id);
      if (!orderId) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }
      const orderStatus = req.body?.orderStatus as AgriMartOrderStatus;
      if (!VALID_ORDER_STATUSES.includes(orderStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const paymentStatus = req.body?.paymentStatus as AgriMartPaymentStatus | undefined;
      if (paymentStatus !== undefined && !VALID_PAYMENT_STATUSES.includes(paymentStatus)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      const order = adminUpdateOrderStatus(db, req.authUser!.id, orderId, {
        orderStatus,
        paymentStatus,
        reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      });
      res.json({ order });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update order status.',
      });
    }
  });

  return router;
}
