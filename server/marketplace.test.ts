import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchCommoditiesFromQuery,
  parsePricePerQuintal,
  parseQuantityToKg,
} from '../shared/cropNames';
import { openDatabase } from './db/connection';
import { initializeSchema } from './db/schema';
import { ingestMarketPricesFromCsv } from './db/ingestMarketPrices';
import { listCommoditySnapshots } from './db/repositories/marketPrices';
import { loginUser, registerUser } from './db/repositories/users';
import { createCropListing, listMarketplaceListings } from './db/repositories/listings';
import {
  listOffersForListing,
  submitBuyerOffer,
  updateBuyerOffer,
  withdrawBuyerOffer,
} from './db/repositories/offers';
import { acceptOfferAndCreateSale, completeSale, listSalesForFarmer } from './db/repositories/sales';
import { getRewardsSummary } from './db/repositories/rewards';
import { listUserNotifications } from './db/repositories/notifications';

test('regional Kannada, Hindi, and English crop queries match exact CSV commodities', () => {
  // Scenario 1: Kannada tomato query
  assert.deepEqual(matchCommoditiesFromQuery('ನನ್ನ ಟೊಮೇಟೊಗೆ ಎಷ್ಟು ಬೆಲೆ ಇದೆ?'), ['Tomato']);
  // Scenario 2: Hindi tomato query
  assert.deepEqual(matchCommoditiesFromQuery('आज टमाटर का क्या भाव है?'), ['Tomato']);
  // Additional Kannada & Hindi crops
  assert.deepEqual(matchCommoditiesFromQuery('ಈರುಳ್ಳಿ ಬೆಲೆ ಎಷ್ಟು?'), ['Onion']);
  assert.deepEqual(matchCommoditiesFromQuery('रागी का भाव बताओ'), ['Ragi(Finger Millet)']);
  assert.deepEqual(matchCommoditiesFromQuery('कपास'), ['Cotton']);
});

test('multilingual quantity and price parsers handle Kannada, Hindi, and English inputs', () => {
  assert.deepEqual(parseQuantityToKg('500 kg'), { quantityKg: 500, display: '500 kg' });
  assert.deepEqual(parseQuantityToKg('500 ಕೆಜಿ'), { quantityKg: 500, display: '500 kg' });
  assert.deepEqual(parseQuantityToKg('5 quintal'), {
    quantityKg: 500,
    display: '5 quintal (500 kg)',
  });
  assert.deepEqual(parseQuantityToKg('5 क्विंटल'), {
    quantityKg: 500,
    display: '5 quintal (500 kg)',
  });
  assert.equal(parsePricePerQuintal('₹2,000 per quintal'), 2000);
  assert.equal(parsePricePerQuintal('೨,೨೫೦'), 2250);
});

test('full end-to-end marketplace flow: register, list 500 kg tomatoes, 2 competing buyer offers, accept 1, complete sale, earn rewards', () => {
  const db = openDatabase(':memory:');
  try {
    initializeSchema(db);
    ingestMarketPricesFromCsv(db);

    // Verify Kannada search in SQLite returns real Tomato CSV data (MSP null, modal 1375.58)
    const kannadaTomato = listCommoditySnapshots(db, { query: 'ಟೊಮೇಟೊ' });
    assert.equal(kannadaTomato.length, 1);
    assert.equal(kannadaTomato[0].commodity, 'Tomato');
    assert.equal(kannadaTomato[0].mspRsPerQuintal, null);
    assert.equal(kannadaTomato[0].latestAvailableModalPrice, 1375.58);

    // 1. Farmer registers (+50 pts)
    const { user: farmer } = registerUser(db, {
      fullName: 'Suresh Gowda',
      phone: '9900112233',
      password: 'secret',
      role: 'farmer',
      preferredLanguage: 'kn-IN',
      village: 'Hunsur',
      district: 'Mysuru',
    });
    assert.equal(getRewardsSummary(db, farmer.id).totalPoints, 50);

    // Login works
    const loggedIn = loginUser(db, '9900112233', 'secret');
    assert.equal(loggedIn.user.id, farmer.id);

    // 2. Two buyers register
    const { user: buyerA } = registerUser(db, {
      fullName: 'Buyer A',
      email: 'a@buyers.in',
      password: 'secret',
      role: 'buyer',
      businessName: 'Mysuru Agro Traders',
      city: 'Mysuru',
    });
    const { user: buyerB } = registerUser(db, {
      fullName: 'Buyer B',
      email: 'b@buyers.in',
      password: 'secret',
      role: 'buyer',
      businessName: 'Karnataka Fresh Co',
      city: 'Bengaluru',
    });

    // 3. Farmer lists 500 kg of tomatoes at ₹2,000/quintal (+30 pts -> 80 pts)
    const listing = createCropListing(db, {
      farmerId: farmer.id,
      cropName: 'Tomato',
      quantityKg: 500,
      location: 'Mysuru',
      expectedPricePerQuintal: 2000,
    });
    assert.equal(listing.commodityMatch, 'Tomato');
    assert.equal(listing.status, 'open');
    assert.equal(getRewardsSummary(db, farmer.id).totalPoints, 80);

    // Marketplace filter finds it
    const openListings = listMarketplaceListings(db, {
      query: 'ಟೊಮೇಟೊ',
      location: 'Mysuru',
      minQuantityKg: 400,
    });
    assert.equal(openListings.length, 1);

    // 4. Buyer A submits ₹2,100/quintal, Buyer B submits ₹2,250/quintal
    const offerA = submitBuyerOffer(db, {
      listingId: listing.id,
      buyerId: buyerA.id,
      offeredPricePerQuintal: 2050,
      quantityKg: 500,
      pickupOrDelivery: 'farm_pickup',
    });
    // Buyer A updates offer to ₹2,100
    const updatedA = updateBuyerOffer(db, buyerA.id, offerA.id, {
      offeredPricePerQuintal: 2100,
      quantityKg: 500,
      pickupOrDelivery: 'farm_pickup',
    });
    assert.equal(updatedA.offeredPricePerQuintal, 2100);

    const offerB = submitBuyerOffer(db, {
      listingId: listing.id,
      buyerId: buyerB.id,
      offeredPricePerQuintal: 2250,
      quantityKg: 500,
      pickupOrDelivery: 'market_delivery',
    });

    // Test buyer withdrawing a temporary offer works cleanly
    const tempOffer = submitBuyerOffer(db, {
      listingId: listing.id,
      buyerId: buyerA.id,
      offeredPricePerQuintal: 1900,
      quantityKg: 200,
      pickupOrDelivery: 'shared_transport',
    });
    const withdrawn = withdrawBuyerOffer(db, buyerA.id, tempOffer.id);
    assert.equal(withdrawn.status, 'withdrawn');

    // 5. Farmer accepts Buyer B's offer (₹2,250/qtl for 500 kg = ₹11,250)
    const sale = acceptOfferAndCreateSale(db, farmer.id, offerB.id);
    assert.equal(sale.status, 'confirmed');
    assert.equal(sale.finalPricePerQuintal, 2250);
    assert.equal(sale.totalAmountInr, 11250);

    // Verify Offer B is accepted and Offer A is automatically rejected
    const offersAfter = listOffersForListing(db, listing.id);
    assert.equal(offersAfter.find((o) => o.id === offerB.id)?.status, 'accepted');
    assert.equal(offersAfter.find((o) => o.id === offerA.id)?.status, 'rejected');

    // 6. Farmer marks sale completed (+100 pts -> 180 pts total)
    const completed = completeSale(db, farmer.id, sale.id);
    assert.equal(completed.status, 'completed');
    assert.ok(completed.completedAt);

    const farmerSales = listSalesForFarmer(db, farmer.id);
    assert.equal(farmerSales.length, 1);
    assert.equal(farmerSales[0].status, 'completed');

    const rewards = getRewardsSummary(db, farmer.id);
    assert.equal(rewards.totalPoints, 180); // 50 + 30 + 100
    assert.equal(rewards.badges.find((b) => b.code === 'direct_seller')?.unlocked, true);

    // Notifications exist for both farmer and winning buyer
    assert.ok(listUserNotifications(db, farmer.id).length >= 3);
    assert.ok(listUserNotifications(db, buyerB.id).length >= 2);
  } finally {
    db.close();
  }
});
