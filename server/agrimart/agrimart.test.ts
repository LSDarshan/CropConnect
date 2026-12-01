import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import { initializeSchema } from '../db/schema.ts';
import { registerUser, getAuthUserById } from '../db/repositories/users.ts';
import { awardRewardPoints, getRewardsSummary } from '../db/repositories/rewards.ts';
import { createAuthMiddleware } from '../auth/middleware.ts';
import { computeAgriMartCheckoutQuote } from './redemption.ts';
import {
  addToCart,
  adminCreateProduct,
  adminListRecentRewardTransactions,
  adminUpdateMarketplaceSettings,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  cancelOrderByFarmer,
  claimOrVerifyAdminAccess,
  getAgriMartWalletSummary,
  getMarketplaceSettings,
  getProductById,
  listCategories,
  listOrdersForUser,
  listProducts,
  placeAgriMartOrder,
  seedInitialAgriMartCatalog,
} from './repository.ts';
import { createAgriMartRouter } from './routes.ts';

function setupAgriMartDb() {
  const db = new DatabaseSync(':memory:');
  initializeSchema(db);
  seedInitialAgriMartCatalog(db);

  const farmerReg = registerUser(db, {
    fullName: 'Ramesh Farmer',
    phone: '9911001100',
    email: 'ramesh.mart@cropconnect.in',
    password: 'password123',
    role: 'farmer',
    preferredLanguage: 'kn-IN',
    village: 'Mandya',
    district: 'Mandya',
  });

  const farmerTwo = registerUser(db, {
    fullName: 'Lakshmi Farmer',
    phone: '9922002200',
    email: 'lakshmi.mart@cropconnect.in',
    password: 'password123',
    role: 'farmer',
    preferredLanguage: 'hi-IN',
    village: 'Mysuru',
    district: 'Mysuru',
  }).user;

  const buyerReg = registerUser(db, {
    fullName: 'Kiran Buyer',
    phone: '9933003300',
    email: 'kiran.mart@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    businessName: 'Kiran Agro',
    city: 'Bengaluru',
  });

  // Registration gives +50 points; award +100 completed sale bonus and seed +5350 for scenario testing (total 5500)
  awardRewardPoints(db, {
    userId: farmerReg.user.id,
    actionType: 'completed_sale',
    description: 'Completed harvest sale rewards',
  });
  db.prepare(
    `INSERT INTO rewards (user_id, action_type, points, description) VALUES (?, 'completed_sale', 5350, 'Accumulated harvest sale bonus')`
  ).run(farmerReg.user.id);

  return {
    db,
    farmer: farmerReg.user,
    farmerToken: farmerReg.token,
    farmerTwo,
    buyer: buyerReg.user,
    buyerToken: buyerReg.token,
  };
}

test('AgriMart catalog: seeds 8 categories, demo items, and supports English/Kannada/Hindi search', () => {
  const { db } = setupAgriMartDb();

  const categories = listCategories(db);
  assert.equal(categories.length, 8);
  assert.ok(categories.some((c) => c.slug === 'fertilizers' && c.nameKn === 'ರಸಗೊಬ್ಬರಗಳು'));
  assert.ok(categories.some((c) => c.slug === 'organic-manure' && c.nameHi === 'जैविक खाद'));

  const allProducts = listProducts(db);
  assert.equal(allProducts.length, 10);
  assert.ok(allProducts.every((p) => p.isDemo));

  const fertResultsEn = listProducts(db, { query: 'fertilizer' });
  assert.ok(fertResultsEn.some((p) => p.sku === 'DEMO-FERT-ORG5'));

  const fertResultsKn = listProducts(db, { query: 'ಗೊಬ್ಬರ' });
  assert.ok(fertResultsKn.length >= 2);

  const fertResultsHi = listProducts(db, { query: 'खाद' });
  assert.ok(fertResultsHi.some((p) => p.sku === 'DEMO-MANURE-NEEM25'));

  const urvarakResultsHi = listProducts(db, { query: 'उर्वरक' });
  assert.ok(urvarakResultsHi.some((p) => p.sku === 'DEMO-FERT-ORG5'));

  const sprayCat = listProducts(db, { categorySlug: 'sprayers' });
  assert.equal(sprayCat.length, 2);
});

test('AgriMart redemption rules match prompt examples and enforce bounds/edge cases', () => {
  const { db } = setupAgriMartDb();
  const settings = getMarketplaceSettings(db);
  assert.equal(settings.pointsPerUnit, 100);
  assert.equal(settings.discountInrPerUnit, 10);

  // Prompt examples:
  // Hand Sprayer: ₹800, 2,000 pts -> ₹600 product net (+ ₹40 delivery = ₹640 total)
  const sprayerQuote = computeAgriMartCheckoutQuote({
    subtotalInr: 800,
    availablePoints: 5000,
    requestedPoints: 2000,
    settings,
  });
  assert.equal(sprayerQuote.validationError, null);
  assert.equal(sprayerQuote.rewardDiscountInr, 200);
  assert.equal(sprayerQuote.deliveryChargesInr, 40);
  assert.equal(sprayerQuote.finalPayableInr, 640);

  // Organic Fertilizer: ₹500, 1,500 pts -> ₹350 product net (+ ₹40 delivery = ₹390 total)
  const fertQuote = computeAgriMartCheckoutQuote({
    subtotalInr: 500,
    availablePoints: 5000,
    requestedPoints: 1500,
    settings,
  });
  assert.equal(fertQuote.validationError, null);
  assert.equal(fertQuote.rewardDiscountInr, 150);
  assert.equal(fertQuote.finalPayableInr, 390);

  // Seed Kit: ₹300, 1,000 pts -> ₹200 product net (+ ₹40 delivery = ₹240 total)
  const seedQuote = computeAgriMartCheckoutQuote({
    subtotalInr: 300,
    availablePoints: 5000,
    requestedPoints: 1000,
    settings,
  });
  assert.equal(seedQuote.validationError, null);
  assert.equal(seedQuote.rewardDiscountInr, 100);
  assert.equal(seedQuote.finalPayableInr, 240);

  // Farming Tool Kit: ₹1,000, 5,000 pts -> ₹500 product net (free delivery >= ₹1,000)
  const toolKitQuote = computeAgriMartCheckoutQuote({
    subtotalInr: 1000,
    availablePoints: 6000,
    requestedPoints: 5000,
    settings,
  });
  assert.equal(toolKitQuote.validationError, null);
  assert.equal(toolKitQuote.rewardDiscountInr, 500);
  assert.equal(toolKitQuote.deliveryChargesInr, 0);
  assert.equal(toolKitQuote.finalPayableInr, 500);

  // Edge cases
  const belowMin = computeAgriMartCheckoutQuote({
    subtotalInr: 800,
    availablePoints: 5000,
    requestedPoints: 50,
    settings,
  });
  assert.match(belowMin.validationError ?? '', /Minimum redemption/);

  const exceedsBalance = computeAgriMartCheckoutQuote({
    subtotalInr: 800,
    availablePoints: 400,
    requestedPoints: 500,
    settings,
  });
  assert.match(exceedsBalance.validationError ?? '', /only have 400/);

  const exceedsMaxPercent = computeAgriMartCheckoutQuote({
    subtotalInr: 500,
    availablePoints: 5000,
    requestedPoints: 3000, // ₹300 > 50% of ₹500
    settings,
  });
  assert.match(exceedsMaxPercent.validationError ?? '', /Maximum redeemable points/);

  const fractionalPts = computeAgriMartCheckoutQuote({
    subtotalInr: 500,
    availablePoints: 5000,
    requestedPoints: 150.5,
    settings,
  });
  assert.match(fractionalPts.validationError ?? '', /whole number/);
});

test('AgriMart cart, atomic checkout, idempotent duplicate guard, wallet ledger, and farmer cancellation', () => {
  const { db, farmer, farmerTwo } = setupAgriMartDb();
  const initialSummary = getRewardsSummary(db, farmer.id);
  assert.equal(initialSummary.totalPoints, 5500);

  const sprayer = listProducts(db, { query: 'Hand Sprayer' })[0]!;
  const initialStock = sprayer.stockQuantity;

  // Reject exceeding stock
  assert.throws(
    () => addToCart(db, farmer.id, sprayer.id, initialStock + 5),
    /available in stock/
  );

  // Add 1 Hand Sprayer (₹800, maxRedeemablePoints 2000)
  const cart = addToCart(db, farmer.id, sprayer.id, 1);
  assert.equal(cart.itemCount, 1);
  assert.equal(cart.quote.subtotalInr, 800);

  // Idempotent checkout using 2,000 points -> ₹200 discount + ₹40 delivery = ₹640 COD pending
  const order = placeAgriMartOrder(db, {
    userId: farmer.id,
    requestedPoints: 2000,
    paymentMethod: 'cod',
    recipientName: 'Ramesh Farmer',
    recipientPhone: '9911001100',
    deliveryAddress: 'Plot 12, Mandya Main Road',
    villageOrCity: 'Mandya',
    district: 'Mandya',
    pincode: '571401',
    idempotencyKey: 'checkout-key-001',
  });

  assert.equal(order.pointsRedeemed, 2000);
  assert.equal(order.rewardDiscountInr, 200);
  assert.equal(order.deliveryChargesInr, 40);
  assert.equal(order.finalPayableInr, 640);
  assert.equal(order.paymentMethod, 'cod');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.orderStatus, 'confirmed');

  // Replaying with same idempotencyKey must return the exact same order without double-deducting
  const replay = placeAgriMartOrder(db, {
    userId: farmer.id,
    requestedPoints: 2000,
    paymentMethod: 'cod',
    recipientName: 'Ramesh Farmer',
    recipientPhone: '9911001100',
    deliveryAddress: 'Plot 12, Mandya Main Road',
    idempotencyKey: 'checkout-key-001',
  });
  assert.equal(replay.id, order.id);

  // Stock decremented once, wallet reflects 5500 - 2000 = 3500 points
  const afterStock = getProductById(db, sprayer.id)!.stockQuantity;
  assert.equal(afterStock, initialStock - 1);

  const walletAfterOrder = getAgriMartWalletSummary(db, farmer.id);
  assert.equal(walletAfterOrder.availablePoints, 3500);
  assert.equal(walletAfterOrder.totalRedeemedPoints, 2000);
  assert.equal(getRewardsSummary(db, farmer.id).totalPoints, 3500);

  // Unrelated farmer cannot cancel another farmer's order
  assert.throws(
    () => cancelOrderByFarmer(db, farmerTwo.id, order.id),
    /not authorized/
  );

  // Farmer cancels order -> points & stock restored idempotently
  const cancelled = cancelOrderByFarmer(db, farmer.id, order.id, 'Changed mind');
  assert.equal(cancelled.orderStatus, 'cancelled');
  assert.equal(getProductById(db, sprayer.id)!.stockQuantity, initialStock);

  const walletAfterCancel = getAgriMartWalletSummary(db, farmer.id);
  assert.equal(walletAfterCancel.availablePoints, 5500);
  assert.equal(walletAfterCancel.totalRefundedPoints, 2000);

  // Repeated cancel is rejected cleanly without double refund
  assert.throws(
    () => cancelOrderByFarmer(db, farmer.id, order.id),
    /cannot be cancelled/
  );
  assert.equal(getAgriMartWalletSummary(db, farmer.id).availablePoints, 5500);
  assert.equal(getProductById(db, sprayer.id)!.stockQuantity, initialStock);
});

test('AgriMart admin verification, settings, product CRUD, and HTTP authorization boundary', async () => {
  const { db, farmer, farmerToken, buyerToken } = setupAgriMartDb();
  const prevEnv = process.env.AGRIMART_ADMIN_PASSCODE;
  delete process.env.AGRIMART_ADMIN_PASSCODE;

  const app = express();
  app.use(express.json());
  const auth = createAuthMiddleware(db);
  const upload = multer({ storage: multer.memoryStorage() });
  app.use('/api/agrimart', createAgriMartRouter(db, auth, upload));

  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}/api/agrimart`;

  try {
    // 1. Unauthenticated / non-admin cannot access admin endpoints
    const unauthAdminRes = await fetch(`${baseUrl}/admin/overview`);
    assert.equal(unauthAdminRes.status, 401);

    const farmerNonAdminRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.equal(farmerNonAdminRes.status, 403);

    const buyerNonAdminRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(buyerNonAdminRes.status, 403);

    // 2. First-run admin claim sets hash atomically; wrong second passcode fails
    const claimRes = await fetch(`${baseUrl}/admin/claim`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ passcode: 'admin-pass-2026' }),
    });
    assert.equal(claimRes.status, 200);

    const wrongClaimRes = await fetch(`${baseUrl}/admin/claim`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${buyerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ passcode: 'wrong-passcode' }),
    });
    assert.equal(wrongClaimRes.status, 403);
    const updatedUser = getAuthUserById(db, farmer.id)!;
    assert.equal(updatedUser.isAdmin, true);

    assert.throws(
      () => claimOrVerifyAdminAccess(db, farmer.id, 'wrong-passcode'),
      /Invalid administrator passcode/
    );

    // 3. Admin creates product, updates settings, and tests tampered checkout payload resistance
    const categories = listCategories(db);
    const createdProduct = adminCreateProduct(db, farmer.id, {
      categoryId: categories[0]!.id,
      nameEn: 'Heavy Duty Weeder',
      unitLabel: '1 unit',
      originalPriceInr: 1500,
      salePriceInr: 1200,
      maxRedeemablePoints: null,
      stockQuantity: 5,
    });
    assert.equal(createdProduct.isDemo, false);

    // Settings update: allow up to 100% discount so points_only order can be tested safely
    const updatedSettings = adminUpdateMarketplaceSettings(db, farmer.id, {
      pointsPerUnit: 100,
      discountInrPerUnit: 10,
      minRedeemPoints: 100,
      maxDiscountPercent: 100,
      deliveryChargeInr: 40,
      freeDeliveryThresholdInr: 1000,
      codEnabled: true,
    });
    assert.equal(updatedSettings.maxDiscountPercent, 100);

    // Farmer adds Heavy Duty Weeder (₹1,200, free delivery) to cart via HTTP with tampered fields
    const addCartRes = await fetch(`${baseUrl}/cart/items`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ productId: createdProduct.id, quantity: 1 }),
    });
    assert.equal(addCartRes.status, 201);

    // Attempt to pass tampered discountInr/finalPayableInr in order body — backend must ignore and compute accurately
    // Farmer has 5,500 points -> discount = ₹550, remaining = ₹650 COD pending
    const checkoutRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requestedPoints: 5500,
        paymentMethod: 'cod',
        recipientName: 'Ramesh Farmer',
        recipientPhone: '9911001100',
        deliveryAddress: 'Farm House 4, Mandya',
        rewardDiscountInr: 999999,
        finalPayableInr: 1,
        paymentStatus: 'paid',
      }),
    });
    assert.equal(checkoutRes.status, 201);
    const checkoutData = (await checkoutRes.json()) as { order: { id: number; rewardDiscountInr: number; finalPayableInr: number; paymentStatus: string } };
    assert.equal(checkoutData.order.rewardDiscountInr, 550);
    assert.equal(checkoutData.order.finalPayableInr, 650);
    assert.equal(checkoutData.order.paymentStatus, 'pending');

    // Admin transitions order confirmed -> processing -> shipped -> delivered -> refunded
    adminUpdateOrderStatus(db, farmer.id, checkoutData.order.id, { orderStatus: 'processing' });
    adminUpdateOrderStatus(db, farmer.id, checkoutData.order.id, { orderStatus: 'shipped' });
    adminUpdateOrderStatus(db, farmer.id, checkoutData.order.id, {
      orderStatus: 'delivered',
      paymentStatus: 'paid',
    });
    const refundedOrder = adminUpdateOrderStatus(db, farmer.id, checkoutData.order.id, {
      orderStatus: 'refunded',
    });
    assert.equal(refundedOrder.orderStatus, 'refunded');
    assert.equal(refundedOrder.paymentStatus, 'refunded');
    assert.equal(getAgriMartWalletSummary(db, farmer.id).availablePoints, 5500);
    assert.equal(getProductById(db, createdProduct.id)!.stockQuantity, 5);

    // Admin can deactivate & verify ledger
    const deactivated = adminUpdateProduct(db, farmer.id, createdProduct.id, { isActive: false });
    assert.equal(deactivated.isActive, false);
    const ledger = adminListRecentRewardTransactions(db, 20);
    assert.ok(ledger.length >= 2);
    assert.ok(listOrdersForUser(db, farmer.id).length >= 1);
  } finally {
    if (prevEnv !== undefined) process.env.AGRIMART_ADMIN_PASSCODE = prevEnv;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
