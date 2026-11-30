import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { initializeSchema } from './db/schema.ts';
import { ingestMarketPricesFromCsv } from './db/ingestMarketPrices.ts';
import { registerUser } from './db/repositories/users.ts';
import { createCropListing } from './db/repositories/listings.ts';
import { listOffersForListing, submitBuyerOffer } from './db/repositories/offers.ts';
import { compareListingOffers } from './comparison/offerComparator.ts';
import {
  createFarmerCounteroffer,
  listCounteroffersForBuyer,
  respondToFarmerCounteroffer,
  sendDraftCounteroffer,
  updateCounterofferDraft,
} from './db/repositories/negotiations.ts';
import {
  ensureInvoiceForSale,
  getInvoicePdfBufferForDownload,
  listInvoicesForUser,
} from './db/repositories/invoices.ts';
import {
  completeSale,
  listSalesForFarmer,
  updateSalePaymentStatus,
} from './db/repositories/sales.ts';
import {
  buildTransactionReportSummary,
  generateAndStoreTransactionReport,
  getReportPdfBufferForDownload,
} from './reports/transactionReports.ts';

function setupTestMarketplace() {
  const db = new DatabaseSync(':memory:');
  initializeSchema(db);
  ingestMarketPricesFromCsv(db);

  const farmer = registerUser(db, {
    fullName: 'Suresh Patil',
    phone: '9900111111',
    email: 'suresh@cropconnect.in',
    password: 'password123',
    role: 'farmer',
    preferredLanguage: 'kn-IN',
    village: 'Kolar',
    district: 'Kolar',
  }).user;

  const buyer1 = registerUser(db, {
    fullName: 'Buyer One',
    phone: '9900222222',
    email: 'b1@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    businessName: 'Kolar Agro Wholesale',
    city: 'Kolar',
  }).user;

  const buyer2 = registerUser(db, {
    fullName: 'Buyer Two',
    phone: '9900333333',
    email: 'b2@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    businessName: 'Bengaluru Fresh Hub',
    city: 'Bengaluru',
  }).user;

  const buyer3 = registerUser(db, {
    fullName: 'Buyer Three',
    phone: '9900444444',
    email: 'b3@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    businessName: 'Deccan Farm Direct',
    city: 'Hubballi',
  }).user;

  const listing = createCropListing(db, {
    farmerId: farmer.id,
    cropName: 'Tomato',
    quantityKg: 500,
    quantityDisplay: '500 kg',
    location: 'Kolar, Karnataka',
    expectedPricePerQuintal: 2600,
    description: 'Fresh grade-A tomatoes harvested today.',
  });

  // 3 competing offers with distinct price, quantity, delivery, and optional charges
  const offer1 = submitBuyerOffer(db, {
    listingId: listing.id,
    buyerId: buyer1.id,
    offeredPricePerQuintal: 2300,
    quantityKg: 500,
    pickupOrDelivery: 'farm_pickup',
    deliveryNotes: 'Direct farm gate pickup tomorrow morning.',
    additionalChargesInr: 0,
    validUntil: '2026-12-15',
  });

  const offer2 = submitBuyerOffer(db, {
    listingId: listing.id,
    buyerId: buyer2.id,
    offeredPricePerQuintal: 2550,
    quantityKg: 350,
    pickupOrDelivery: 'market_delivery',
    deliveryNotes: 'Deliver to Bengaluru APMC.',
    // Deliberately omitted additionalChargesInr to test missing-value honesty
  });

  const offer3 = submitBuyerOffer(db, {
    listingId: listing.id,
    buyerId: buyer3.id,
    offeredPricePerQuintal: 2450,
    quantityKg: 500,
    pickupOrDelivery: 'farm_pickup',
    deliveryNotes: 'Farm pickup + immediate UPI settlement.',
    additionalChargesInr: null,
    validUntil: '2026-12-20',
  });

  return { db, farmer, buyer1, buyer2, buyer3, listing, offer1, offer2, offer3 };
}

test('Feature 1: deterministic offer comparison ranks by preference and never invents missing charges', () => {
  const { db, listing, offer2, offer3 } = setupTestMarketplace();
  const offers = listOffersForListing(db, listing.id);

  const balanced = compareListingOffers({ listing, offers, preference: 'balanced' });
  assert.equal(balanced.totalActiveOffers, 3);
  assert.equal(balanced.highestPricePerQuintal, 2550);
  assert.equal(balanced.highestPriceOfferId, offer2.id);
  // Offer 3 (₹2450, 500kg full quantity, farm pickup) beats Offer 2 (₹2550, 350kg partial, market delivery) on balanced preference!
  assert.equal(balanced.bestMatchingOfferId, offer3.id);

  const offer2Card = balanced.offers.find((o) => o.offer.id === offer2.id)!;
  assert.equal(offer2Card.additionalChargesInr, null);
  assert.equal(offer2Card.netPayableAmountInr, null);
  assert.equal(offer2Card.totalOfferedAmountInr, 8925); // 3.5 qtl * 2550
  assert.equal(offer2Card.isFullQuantityMatch, false);
  assert.ok(
    offer2Card.importantConditions.some((c) => c.includes('Additional charges not specified'))
  );

  const pickupPref = compareListingOffers({ listing, offers, preference: 'farm_pickup' });
  assert.equal(pickupPref.bestMatchingOfferId, offer3.id);
});

test('Feature 2 & 3: counteroffer requires explicit farmer approval, buyer acceptance finalizes sale and generates idempotent PDF invoice', async () => {
  const { db, farmer, buyer3, buyer1, offer3 } = setupTestMarketplace();

  // Attempting to send immediately without farmerApproved=true must throw
  assert.throws(() => {
    createFarmerCounteroffer(db, farmer.id, {
      offerId: offer3.id,
      proposedPricePerQuintal: 2600,
      proposedQuantityKg: 500,
      pickupOrDelivery: 'farm_pickup',
      message: 'Please match ₹2,600/quintal.',
      sendImmediately: true,
      farmerApproved: false,
    });
  }, /Explicit farmer approval is required/);

  // Farmer creates draft, edits it, then explicitly approves and sends
  const draft = createFarmerCounteroffer(db, farmer.id, {
    offerId: offer3.id,
    proposedPricePerQuintal: 2620,
    proposedQuantityKg: 500,
    pickupOrDelivery: 'farm_pickup',
    message: 'Initial draft',
    aiSuggestedPricePerQuintal: 2600,
    aiRationale: 'Matches farmer target and reflects 500 kg full-lot farm pickup.',
    sendImmediately: false,
  });
  assert.equal(draft.status, 'draft');
  // Buyer cannot see unsent drafts
  assert.equal(listCounteroffersForBuyer(db, buyer3.id).length, 0);

  const edited = updateCounterofferDraft(db, farmer.id, draft.id, {
    proposedPricePerQuintal: 2580,
    proposedQuantityKg: 500,
    pickupOrDelivery: 'farm_pickup',
    message: 'Can you confirm ₹2,580/qtl for all 500 kg with farm pickup?',
  });
  assert.equal(edited.proposedPricePerQuintal, 2580);

  const sent = sendDraftCounteroffer(db, farmer.id, edited.id, true);
  assert.equal(sent.status, 'sent');
  assert.equal(listCounteroffersForBuyer(db, buyer3.id).length, 1);

  // Buyer accepts the counteroffer -> sale is finalized automatically at ₹2,580 * 5 qtl = ₹12,900
  const response = respondToFarmerCounteroffer(db, buyer3.id, sent.id, {
    action: 'accept',
    note: 'Agreed! Vehicle scheduled for 7 AM.',
  });
  assert.equal(response.counteroffer.status, 'buyer_accepted');
  assert.ok(response.sale);
  assert.equal(response.sale!.finalPricePerQuintal, 2580);
  assert.equal(response.sale!.quantityKg, 500);
  assert.equal(response.sale!.totalAmountInr, 12900);

  // Idempotent Smart Invoice generation
  const inv1 = await ensureInvoiceForSale(db, response.sale!, { language: 'kn-IN' });
  const inv2 = await ensureInvoiceForSale(db, response.sale!, { language: 'en-IN' });
  assert.equal(inv1.id, inv2.id);
  assert.equal(inv1.invoiceNumber, inv2.invoiceNumber);
  assert.equal(inv1.finalPayableInr, 12900);
  assert.equal(inv1.isGstInvoice, false);
  assert.equal(listInvoicesForUser(db, farmer.id, 'farmer').length, 1);
  assert.equal(listInvoicesForUser(db, buyer3.id, 'buyer').length, 1);

  // Authorized farmer & buyer can download valid PDF binary; unrelated buyer1 is blocked
  const farmerPdf = await getInvoicePdfBufferForDownload(db, inv1.id, farmer.id, 'kn-IN');
  assert.equal(farmerPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(farmerPdf.buffer.length > 1500);

  const buyerPdf = await getInvoicePdfBufferForDownload(db, inv1.id, buyer3.id, 'hi-IN');
  assert.equal(buyerPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

  await assert.rejects(
    () => getInvoicePdfBufferForDownload(db, inv1.id, buyer1.id),
    /not authorized/
  );

  // Payment update syncs cleanly to invoice and transaction report
  completeSale(db, farmer.id, response.sale!.id);
  const paidSale = updateSalePaymentStatus(db, buyer3, response.sale!.id, {
    paymentStatus: 'paid',
    paymentReference: 'UPI-20261130-8899',
  });
  const syncedInv = await ensureInvoiceForSale(db, paidSale, { language: 'en-IN' });
  assert.equal(syncedInv.paymentStatus, 'paid');
  assert.equal(syncedInv.paymentReference, 'UPI-20261130-8899');
});

test('Feature 4: Transaction Reports aggregate deterministically, flag anomalies, and generate valid PDF', async () => {
  const { db, farmer, buyer3, offer3 } = setupTestMarketplace();
  const sent = createFarmerCounteroffer(db, farmer.id, {
    offerId: offer3.id,
    proposedPricePerQuintal: 2500,
    proposedQuantityKg: 500,
    pickupOrDelivery: 'farm_pickup',
    message: 'Confirm ₹2,500/qtl',
    sendImmediately: true,
    farmerApproved: true,
  });
  const { sale } = respondToFarmerCounteroffer(db, buyer3.id, sent.id, { action: 'accept' });
  assert.ok(sale);
  // Complete sale while payment is still pending -> should trigger completed_unpaid anomaly flag
  completeSale(db, farmer.id, sale!.id);

  const farmerSales = listSalesForFarmer(db, farmer.id);
  const today = new Date().toISOString().slice(0, 10);
  const summary = buildTransactionReportSummary({
    sales: farmerSales,
    role: 'farmer',
    userName: farmer.fullName,
    periodType: 'monthly',
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  });

  assert.equal(summary.totalTransactions, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.totalQuantityKg, 500);
  assert.equal(summary.totalValueInr, 12500);
  assert.equal(summary.paymentSummary.pendingCount, 1);
  assert.equal(summary.cropSummary[0].cropName, 'Tomato');
  assert.ok(summary.anomalies.some((a) => a.code === 'completed_unpaid'));

  const generated = await generateAndStoreTransactionReport(db, farmer, {
    periodType: 'monthly',
    language: 'kn-IN',
  });
  const pdf = await getReportPdfBufferForDownload(db, generated.report.id, farmer.id);
  assert.equal(pdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.buffer.length > 2000);
});
