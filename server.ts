import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import type {
  FarmerOfferPreference,
  LanguageCode,
  PaymentStatus,
  PickupOrDelivery,
  ReportPeriodType,
  UserRole,
} from './shared/types.ts';
import { getDatabase } from './server/db/connection.ts';
import { initializeSchema } from './server/db/schema.ts';
import { ingestMarketPricesFromCsv } from './server/db/ingestMarketPrices.ts';
import {
  getMarketDatasetSummary,
  listCommoditySnapshots,
  listMarketPriceRecords,
} from './server/db/repositories/marketPrices.ts';
import {
  deleteSession,
  loginUser,
  registerUser,
  seedInitialMarketplaceData,
  updateUserLanguage,
} from './server/db/repositories/users.ts';
import {
  cancelFarmerListing,
  createCropListing,
  getListingById,
  listFarmerListings,
  listMarketplaceListings,
} from './server/db/repositories/listings.ts';
import {
  listOffersForBuyer,
  listOffersForFarmer,
  listOffersForListing,
  rejectBuyerOffer,
  submitBuyerOffer,
  updateBuyerOffer,
  withdrawBuyerOffer,
} from './server/db/repositories/offers.ts';
import {
  acceptOfferAndCreateSale,
  cancelSale,
  completeSale,
  getSaleById,
  listSalesForBuyer,
  listSalesForFarmer,
  updateSalePaymentStatus,
} from './server/db/repositories/sales.ts';
import {
  cancelFarmerCounteroffer,
  createFarmerCounteroffer,
  listCounteroffersForBuyer,
  listCounteroffersForFarmer,
  respondToFarmerCounteroffer,
  sendDraftCounteroffer,
  updateCounterofferDraft,
} from './server/db/repositories/negotiations.ts';
import {
  ensureInvoiceForSale,
  getInvoiceInternalById,
  getInvoicePdfBufferForDownload,
  listInvoicesForUser,
} from './server/db/repositories/invoices.ts';
import { compareListingOffers } from './server/comparison/offerComparator.ts';
import {
  generateAndStoreTransactionReport,
  getReportPdfBufferForDownload,
  getUserTransactionReportSummary,
  listUserTransactionReports,
} from './server/reports/transactionReports.ts';
import { awardRewardPoints, getRewardsSummary } from './server/db/repositories/rewards.ts';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './server/db/repositories/notifications.ts';
import {
  createAuthMiddleware,
  type AuthenticatedRequest,
} from './server/auth/middleware.ts';
import { seedInitialAgriMartCatalog } from './server/agrimart/repository.ts';
import { createAgriMartRouter } from './server/agrimart/routes.ts';
const UPLOAD_ROOT = path.resolve(process.cwd(), 'data', 'uploads');

function ensureUploadDir(): string {
  if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  }
  return UPLOAD_ROOT;
}

const ALLOWED_IMAGE_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const cropImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureUploadDir()),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_IMAGE_MIME.get(file.mimetype.toLowerCase()) || '.jpg';
      cb(null, `crop-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WEBP, or GIF images are supported.'));
    }
  },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function resolveSafeUploadPath(filename: string): string | null {
  const baseName = path.basename(filename);
  if (!baseName || baseName !== filename || baseName.includes('..')) {
    return null;
  }
  const candidate = path.resolve(ensureUploadDir(), baseName);
  if (!candidate.startsWith(UPLOAD_ROOT + path.sep)) {
    return null;
  }
  if (!fs.existsSync(candidate)) {
    return null;
  }
  return candidate;
}
import {
  explainBuyerOffersWithAI,
  runAgriculturalAssistant,
} from './server/ai/assistant.ts';
import { runCropConnectNegotiatorAI } from './server/ai/negotiator.ts';
import {
  explainInvoiceWithAI,
  explainTransactionsWithAI,
} from './server/ai/transactionIntelligence.ts';
import { formatGeminiError } from './server/ai/geminiClient.ts';
import { synthesizeFarmerSpeech, transcribeFarmerAudio } from './server/ai/voice.ts';

const VALID_LANGUAGES: LanguageCode[] = ['kn-IN', 'hi-IN', 'en-IN'];
const VALID_PREFERENCES: FarmerOfferPreference[] = [
  'balanced',
  'highest_payout',
  'farm_pickup',
  'full_quantity',
];
const VALID_PERIODS: ReportPeriodType[] = ['daily', 'weekly', 'monthly', 'custom'];

function parsePreference(raw: unknown): FarmerOfferPreference {
  if (typeof raw === 'string' && VALID_PREFERENCES.includes(raw as FarmerOfferPreference)) {
    return raw as FarmerOfferPreference;
  }
  return 'balanced';
}

function parseReportPeriod(raw: unknown): ReportPeriodType {
  if (typeof raw === 'string' && VALID_PERIODS.includes(raw as ReportPeriodType)) {
    return raw as ReportPeriodType;
  }
  return 'monthly';
}

function parseLanguage(raw: unknown): LanguageCode {
  if (typeof raw === 'string' && VALID_LANGUAGES.includes(raw as LanguageCode)) {
    return raw as LanguageCode;
  }
  return 'kn-IN';
}

function parsePositiveInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function startServer() {
  const db = getDatabase();
  initializeSchema(db);
  const ingestion = ingestMarketPricesFromCsv(db);
  seedInitialMarketplaceData(db);
  seedInitialAgriMartCatalog(db);
  console.log(
    `[CropConnect] SQLite ready — ${ingestion.totalRowsInTable} market price records across ${ingestion.distinctCommodities} commodities ingested.`
  );

  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const { optionalAuth, requireAuth, requireRole, requireAdmin } = createAuthMiddleware(db);

  // --- CropConnect AgriMart Marketplace Routes ---
  app.use(
    '/api/agrimart',
    createAgriMartRouter(db, { requireAuth, requireRole, requireAdmin }, cropImageUpload)
  );

  // --- Safe Uploaded Crop Image Serving ---
  app.get('/uploads/:filename', (req, res) => {
    const safePath = resolveSafeUploadPath(req.params.filename);
    if (!safePath) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(safePath);
  });

  // --- Health ---
  app.get('/api/health', (_req, res) => {
    try {
      const summary = getMarketDatasetSummary(db);
      res.json({
        status: 'ok',
        service: 'CropConnect',
        recordsLoaded: summary.totalRecords,
        commoditiesLoaded: summary.totalCommodities,
        reportDate: summary.reportDate,
      });
    } catch (error) {
      console.error('[CropConnect] Health check failed:', error);
      res.status(500).json({ error: 'Database is unavailable.' });
    }
  });

  // --- Auth & Profile ---
  app.post('/api/auth/register', (req, res) => {
    try {
      const body = req.body ?? {};
      const role: UserRole = body.role === 'buyer' ? 'buyer' : 'farmer';
      const result = registerUser(db, {
        fullName: String(body.fullName ?? ''),
        phone: typeof body.phone === 'string' ? body.phone : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
        password: String(body.password ?? ''),
        role,
        preferredLanguage: parseLanguage(body.preferredLanguage),
        village: typeof body.village === 'string' ? body.village : undefined,
        district: typeof body.district === 'string' ? body.district : undefined,
        businessName: typeof body.businessName === 'string' ? body.businessName : undefined,
        businessType: typeof body.businessType === 'string' ? body.businessType : undefined,
        city: typeof body.city === 'string' ? body.city : undefined,
      });
      res.status(201).json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Registration failed.',
      });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const body = req.body ?? {};
      const result = loginUser(db, String(body.identifier ?? ''), String(body.password ?? ''));
      res.json(result);
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Invalid credentials.',
      });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.sessionToken) {
      deleteSession(db, req.sessionToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.patch('/api/auth/language', requireAuth, (req: AuthenticatedRequest, res) => {
    const lang = parseLanguage(req.body?.language);
    const updated = updateUserLanguage(db, req.authUser!.id, lang);
    res.json({ user: updated });
  });

  // --- Market Prices (CSV Intelligence) ---
  app.get('/api/market-prices/summary', (_req, res) => {
    try {
      res.json(getMarketDatasetSummary(db));
    } catch (error) {
      console.error('[CropConnect] Summary error:', error);
      res.status(500).json({ error: 'Failed to load market dataset summary.' });
    }
  });

  app.get('/api/market-prices', (req, res) => {
    try {
      const group = typeof req.query.group === 'string' ? req.query.group.slice(0, 80) : undefined;
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
      const view = req.query.view === 'records' ? 'records' : 'snapshots';

      if (view === 'records') {
        const records = listMarketPriceRecords(db, { group, query });
        res.json({ records, count: records.length });
        return;
      }

      const commodities = listCommoditySnapshots(db, { group, query });
      res.json({ commodities, count: commodities.length });
    } catch (error) {
      console.error('[CropConnect] Market query error:', error);
      res.status(500).json({ error: 'Failed to query market prices.' });
    }
  });

  // --- Gemini Voice & Agricultural Assistant ---
  app.post('/api/ai/assistant', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.slice(0, 800) : '';
      const language = parseLanguage(req.body?.language);
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .slice(-6)
            .filter(
              (m: unknown): m is { role: 'user' | 'assistant'; text: string } =>
                typeof m === 'object' &&
                m !== null &&
                ((m as { role?: unknown }).role === 'user' ||
                  (m as { role?: unknown }).role === 'assistant') &&
                typeof (m as { text?: unknown }).text === 'string'
            )
        : [];

      const reply = await runAgriculturalAssistant(db, {
        question,
        language,
        user: req.authUser ?? null,
        history,
      });
      res.json(reply);
    } catch (error) {
      console.error('[CropConnect] Assistant error:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post(
    '/api/ai/compare-offers',
    requireRole('farmer'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const listingId = parsePositiveInt(req.body?.listingId);
        if (!listingId) {
          res.status(400).json({ error: 'Valid listingId is required.' });
          return;
        }
        const listing = getListingById(db, listingId);
        if (!listing || listing.farmerId !== req.authUser!.id) {
          res.status(404).json({ error: 'Crop listing not found.' });
          return;
        }
        const offers = listOffersForListing(db, listingId);
        const language = parseLanguage(req.body?.language ?? req.authUser!.preferredLanguage);

        const result = await explainBuyerOffersWithAI(db, { listing, offers, language });
        res.json(result);
      } catch (error) {
        console.error('[CropConnect] Offer comparison error:', error);
        const formatted = formatGeminiError(error);
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  app.post('/api/voice/transcribe', (req, res) => {
    audioUpload.single('audio')(req, res, async (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({
          error:
            uploadErr instanceof Error
              ? uploadErr.message
              : 'Could not read the recorded audio file.',
        });
        return;
      }
      try {
        if (!req.file || !req.file.buffer.length) {
          res.status(400).json({ error: 'Audio recording is required.' });
          return;
        }
        const language = parseLanguage(req.body?.language);
        const transcript = await transcribeFarmerAudio({
          audioBuffer: req.file.buffer,
          mimeType: req.file.mimetype || 'audio/webm',
          language,
        });
        res.json({ transcript, language });
      } catch (error) {
        console.error('[CropConnect] Transcription error:', error);
        const formatted = formatGeminiError(error);
        res.status(formatted.status).json({ error: formatted.message });
      }
    });
  });

  app.post('/api/voice/speak', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const language = parseLanguage(req.body?.language);
      const result = await synthesizeFarmerSpeech({ text, language });
      res.json(result);
    } catch (error) {
      console.error('[CropConnect] TTS error:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Crop Photo Upload ---
  app.post('/api/uploads/crop-image', requireRole('farmer'), (req, res) => {
    cropImageUpload.single('photo')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select an image file.' });
        return;
      }
      res.status(201).json({
        filePath: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        fileSizeBytes: req.file.size,
      });
    });
  });

  // --- Crop Listings ---
  app.get('/api/listings', (req, res) => {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
      const location =
        typeof req.query.location === 'string' ? req.query.location.slice(0, 120) : undefined;
      const minQuantityKg =
        typeof req.query.minQuantityKg === 'string' && req.query.minQuantityKg.trim() !== ''
          ? Number(req.query.minQuantityKg)
          : undefined;

      const listings = listMarketplaceListings(db, {
        query,
        location,
        minQuantityKg: Number.isFinite(minQuantityKg) ? minQuantityKg : undefined,
      });
      res.json({ listings });
    } catch (error) {
      console.error('[CropConnect] List marketplace error:', error);
      res.status(500).json({ error: 'Failed to load crop listings.' });
    }
  });

  app.get('/api/farmer/listings', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const listings = listFarmerListings(db, req.authUser!.id);
      res.json({ listings });
    } catch (error) {
      console.error('[CropConnect] Farmer listings error:', error);
      res.status(500).json({ error: 'Failed to load your crop listings.' });
    }
  });

  app.post('/api/listings', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const imagePayload =
        body.image &&
        typeof body.image.filePath === 'string' &&
        body.image.filePath.startsWith('/uploads/')
          ? {
              filePath: String(body.image.filePath),
              mimeType: String(body.image.mimeType ?? 'image/jpeg'),
              fileSizeBytes: Number(body.image.fileSizeBytes ?? 0),
            }
          : null;

      const listing = createCropListing(db, {
        farmerId: req.authUser!.id,
        cropName: String(body.cropName ?? ''),
        quantityKg: Number(body.quantityKg),
        quantityDisplay:
          typeof body.quantityDisplay === 'string' ? body.quantityDisplay : undefined,
        location: String(body.location ?? ''),
        expectedPricePerQuintal: Number(body.expectedPricePerQuintal),
        description: typeof body.description === 'string' ? body.description : '',
        image: imagePayload,
      });

      res.status(201).json({ listing });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not publish crop listing.',
      });
    }
  });

  app.post('/api/listings/:id/cancel', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const listingId = parsePositiveInt(req.params.id);
      if (!listingId) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
      }
      const listing = cancelFarmerListing(db, req.authUser!.id, listingId);
      res.json({ listing });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not cancel listing.',
      });
    }
  });

  // --- Buyer Offers ---
  app.get('/api/listings/:id/offers', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const listingId = parsePositiveInt(req.params.id);
      if (!listingId) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
      }
      const listing = getListingById(db, listingId);
      if (!listing) {
        res.status(404).json({ error: 'Crop listing not found.' });
        return;
      }
      const allOffers = listOffersForListing(db, listingId);
      // Farmers see all offers on their listing; buyers see only their own offers on that listing
      const visibleOffers =
        req.authUser!.role === 'farmer' && listing.farmerId === req.authUser!.id
          ? allOffers
          : allOffers.filter((o) => o.buyerId === req.authUser!.id);

      res.json({ offers: visibleOffers });
    } catch (error) {
      console.error('[CropConnect] Listing offers error:', error);
      res.status(500).json({ error: 'Failed to load buyer offers.' });
    }
  });

  app.get('/api/farmer/offers', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const offers = listOffersForFarmer(db, req.authUser!.id);
      res.json({ offers });
    } catch (error) {
      console.error('[CropConnect] Farmer offers error:', error);
      res.status(500).json({ error: 'Failed to load buyer offers.' });
    }
  });

  app.get('/api/buyer/offers', requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    try {
      const offers = listOffersForBuyer(db, req.authUser!.id);
      res.json({ offers });
    } catch (error) {
      console.error('[CropConnect] Buyer offers error:', error);
      res.status(500).json({ error: 'Failed to load your offers.' });
    }
  });

  app.post('/api/offers', requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const listingId = parsePositiveInt(body.listingId);
      if (!listingId) {
        res.status(400).json({ error: 'Valid listingId is required.' });
        return;
      }
      const offer = submitBuyerOffer(db, {
        listingId,
        buyerId: req.authUser!.id,
        offeredPricePerQuintal: Number(body.offeredPricePerQuintal),
        quantityKg: Number(body.quantityKg),
        pickupOrDelivery: body.pickupOrDelivery as PickupOrDelivery,
        deliveryNotes: typeof body.deliveryNotes === 'string' ? body.deliveryNotes : '',
        additionalChargesInr:
          body.additionalChargesInr !== undefined &&
          body.additionalChargesInr !== null &&
          body.additionalChargesInr !== ''
            ? Number(body.additionalChargesInr)
            : null,
        validUntil: typeof body.validUntil === 'string' ? body.validUntil : null,
      });
      res.status(201).json({ offer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not submit buyer offer.',
      });
    }
  });

  app.patch('/api/offers/:id', requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    try {
      const offerId = parsePositiveInt(req.params.id);
      if (!offerId) {
        res.status(400).json({ error: 'Invalid offer ID.' });
        return;
      }
      const body = req.body ?? {};
      const offer = updateBuyerOffer(db, req.authUser!.id, offerId, {
        offeredPricePerQuintal: Number(body.offeredPricePerQuintal),
        quantityKg: Number(body.quantityKg),
        pickupOrDelivery: body.pickupOrDelivery as PickupOrDelivery,
        deliveryNotes: typeof body.deliveryNotes === 'string' ? body.deliveryNotes : '',
        additionalChargesInr:
          body.additionalChargesInr !== undefined
            ? body.additionalChargesInr === '' || body.additionalChargesInr === null
              ? null
              : Number(body.additionalChargesInr)
            : undefined,
        validUntil:
          body.validUntil !== undefined
            ? typeof body.validUntil === 'string'
              ? body.validUntil
              : null
            : undefined,
      });
      res.json({ offer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update buyer offer.',
      });
    }
  });

  app.post('/api/offers/:id/withdraw', requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    try {
      const offerId = parsePositiveInt(req.params.id);
      if (!offerId) {
        res.status(400).json({ error: 'Invalid offer ID.' });
        return;
      }
      const offer = withdrawBuyerOffer(db, req.authUser!.id, offerId);
      res.json({ offer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not withdraw buyer offer.',
      });
    }
  });

  app.post('/api/offers/:id/accept', requireRole('farmer'), async (req: AuthenticatedRequest, res) => {
    try {
      const offerId = parsePositiveInt(req.params.id);
      if (!offerId) {
        res.status(400).json({ error: 'Invalid offer ID.' });
        return;
      }
      const sale = acceptOfferAndCreateSale(db, req.authUser!.id, offerId);
      const invoice = await ensureInvoiceForSale(db, sale, {
        language: req.authUser!.preferredLanguage,
      });
      const updatedSale = getSaleById(db, sale.id) ?? sale;
      res.status(201).json({ sale: updatedSale, invoice });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not accept buyer offer.',
      });
    }
  });

  app.post('/api/offers/:id/reject', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const offerId = parsePositiveInt(req.params.id);
      if (!offerId) {
        res.status(400).json({ error: 'Invalid offer ID.' });
        return;
      }
      const offer = rejectBuyerOffer(db, req.authUser!.id, offerId);
      res.json({ offer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not reject buyer offer.',
      });
    }
  });

  // --- Feature 1: Intelligent Buyer Offer Comparison (Deterministic Backend) ---
  app.get(
    '/api/farmer/listings/:listingId/compare-offers',
    requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const listingId = parsePositiveInt(req.params.listingId);
        if (!listingId) {
          res.status(400).json({ error: 'Valid listing ID is required.' });
          return;
        }
        const listing = getListingById(db, listingId);
        if (!listing || listing.farmerId !== req.authUser!.id) {
          res.status(404).json({ error: 'Crop listing not found for your account.' });
          return;
        }
        const offers = listOffersForListing(db, listing.id);
        const marketReference = listing.commodityMatch
          ? (listCommoditySnapshots(db, { commodities: [listing.commodityMatch] })[0] ?? null)
          : null;
        const preference = parsePreference(req.query.preference);
        const comparison = compareListingOffers({
          listing,
          offers,
          preference,
          marketReference,
        });
        res.json({ comparison });
      } catch (error) {
        console.error('[CropConnect] Offer comparison failed:', error);
        res.status(500).json({ error: 'Could not compare buyer offers right now.' });
      }
    }
  );

  // --- Feature 2: CropConnect Negotiator AI & Counteroffer Workflow ---
  app.post(
    '/api/negotiator/analyze',
    requireRole('farmer'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const listingId = parsePositiveInt(req.body?.listingId);
        if (!listingId) {
          res.status(400).json({ error: 'Valid listingId is required.' });
          return;
        }
        const listing = getListingById(db, listingId);
        if (!listing || listing.farmerId !== req.authUser!.id) {
          res.status(404).json({ error: 'Crop listing not found for your account.' });
          return;
        }
        const language = parseLanguage(req.body?.language ?? req.authUser!.preferredLanguage);
        const preference = parsePreference(req.body?.preference);
        const targetOfferId = req.body?.targetOfferId
          ? parsePositiveInt(req.body.targetOfferId) ?? undefined
          : undefined;

        const analysis = await runCropConnectNegotiatorAI(db, {
          listing,
          language,
          preference,
          targetOfferId,
        });
        res.json({ analysis });
      } catch (error) {
        console.error('[CropConnect] Negotiator AI error:', error);
        const formatted = formatGeminiError(error);
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  app.get('/api/farmer/negotiations', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const counteroffers = listCounteroffersForFarmer(db, req.authUser!.id);
      res.json({ counteroffers });
    } catch (error) {
      console.error('[CropConnect] Farmer negotiations error:', error);
      res.status(500).json({ error: 'Failed to load negotiation history.' });
    }
  });

  app.get('/api/buyer/negotiations', requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    try {
      const counteroffers = listCounteroffersForBuyer(db, req.authUser!.id);
      res.json({ counteroffers });
    } catch (error) {
      console.error('[CropConnect] Buyer negotiations error:', error);
      res.status(500).json({ error: 'Failed to load counteroffers.' });
    }
  });

  app.post(
    '/api/negotiations/counteroffer',
    requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body ?? {};
        const offerId = parsePositiveInt(body.offerId);
        if (!offerId) {
          res.status(400).json({ error: 'Valid offerId is required.' });
          return;
        }
        const counteroffer = createFarmerCounteroffer(db, req.authUser!.id, {
          offerId,
          proposedPricePerQuintal: Number(body.proposedPricePerQuintal),
          proposedQuantityKg: Number(body.proposedQuantityKg),
          pickupOrDelivery: body.pickupOrDelivery as PickupOrDelivery,
          message: typeof body.message === 'string' ? body.message : '',
          aiSuggestedPricePerQuintal:
            body.aiSuggestedPricePerQuintal !== undefined && body.aiSuggestedPricePerQuintal !== null
              ? Number(body.aiSuggestedPricePerQuintal)
              : null,
          aiRationale: typeof body.aiRationale === 'string' ? body.aiRationale : null,
          sendImmediately: Boolean(body.sendImmediately),
          farmerApproved: Boolean(body.farmerApproved),
        });
        res.status(201).json({ counteroffer });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not create counteroffer.',
        });
      }
    }
  );

  app.patch('/api/negotiations/:id', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid counteroffer ID.' });
        return;
      }
      const body = req.body ?? {};
      const counteroffer = updateCounterofferDraft(db, req.authUser!.id, id, {
        proposedPricePerQuintal: Number(body.proposedPricePerQuintal),
        proposedQuantityKg: Number(body.proposedQuantityKg),
        pickupOrDelivery: body.pickupOrDelivery as PickupOrDelivery,
        message: typeof body.message === 'string' ? body.message : '',
      });
      res.json({ counteroffer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update counteroffer draft.',
      });
    }
  });

  app.post('/api/negotiations/:id/send', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid counteroffer ID.' });
        return;
      }
      const counteroffer = sendDraftCounteroffer(
        db,
        req.authUser!.id,
        id,
        Boolean(req.body?.farmerApproved)
      );
      res.json({ counteroffer });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not send counteroffer.',
      });
    }
  });

  app.post(
    '/api/negotiations/:id/cancel',
    requireRole('farmer'),
    (req: AuthenticatedRequest, res) => {
      try {
        const id = parsePositiveInt(req.params.id);
        if (!id) {
          res.status(400).json({ error: 'Invalid counteroffer ID.' });
          return;
        }
        const counteroffer = cancelFarmerCounteroffer(db, req.authUser!.id, id);
        res.json({ counteroffer });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not cancel counteroffer.',
        });
      }
    }
  );

  app.post(
    '/api/negotiations/:id/respond',
    requireRole('buyer'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = parsePositiveInt(req.params.id);
        if (!id) {
          res.status(400).json({ error: 'Invalid counteroffer ID.' });
          return;
        }
        const body = req.body ?? {};
        const action = body.action as 'accept' | 'reject' | 'revise';
        if (!['accept', 'reject', 'revise'].includes(action)) {
          res.status(400).json({ error: 'Action must be accept, reject, or revise.' });
          return;
        }
        const result = respondToFarmerCounteroffer(db, req.authUser!.id, id, {
          action,
          revisedPricePerQuintal:
            body.revisedPricePerQuintal !== undefined
              ? Number(body.revisedPricePerQuintal)
              : undefined,
          revisedQuantityKg:
            body.revisedQuantityKg !== undefined ? Number(body.revisedQuantityKg) : undefined,
          pickupOrDelivery: body.pickupOrDelivery as PickupOrDelivery | undefined,
          note: typeof body.note === 'string' ? body.note : '',
        });

        let invoice = null;
        let finalSale = result.sale;
        if (result.sale) {
          invoice = await ensureInvoiceForSale(db, result.sale, {
            language: req.authUser!.preferredLanguage,
          });
          finalSale = getSaleById(db, result.sale.id) ?? result.sale;
        }
        res.json({ counteroffer: result.counteroffer, sale: finalSale, invoice });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not process buyer response.',
        });
      }
    }
  );

  // --- Sales & Transaction Lifecycle ---
  app.get('/api/sales', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const sales =
        req.authUser!.role === 'farmer'
          ? listSalesForFarmer(db, req.authUser!.id)
          : listSalesForBuyer(db, req.authUser!.id);
      res.json({ sales });
    } catch (error) {
      console.error('[CropConnect] Sales fetch error:', error);
      res.status(500).json({ error: 'Failed to load sales.' });
    }
  });

  app.post(
    '/api/sales/:id/complete',
    requireRole('farmer'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const saleId = parsePositiveInt(req.params.id);
        if (!saleId) {
          res.status(400).json({ error: 'Invalid sale ID.' });
          return;
        }
        const sale = completeSale(db, req.authUser!.id, saleId);
        const invoice = await ensureInvoiceForSale(db, sale, {
          language: req.authUser!.preferredLanguage,
        });
        res.json({ sale: getSaleById(db, sale.id) ?? sale, invoice });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Could not complete sale.',
        });
      }
    }
  );

  app.post('/api/sales/:id/payment', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const saleId = parsePositiveInt(req.params.id);
      if (!saleId) {
        res.status(400).json({ error: 'Invalid sale ID.' });
        return;
      }
      const sale = updateSalePaymentStatus(db, req.authUser!, saleId, {
        paymentStatus: req.body?.paymentStatus as PaymentStatus,
        paymentReference:
          typeof req.body?.paymentReference === 'string' ? req.body.paymentReference : null,
      });
      const invoice = await ensureInvoiceForSale(db, sale, {
        language: req.authUser!.preferredLanguage,
      });
      res.json({ sale: getSaleById(db, sale.id) ?? sale, invoice });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not update payment status.',
      });
    }
  });

  app.post('/api/sales/:id/cancel', requireRole('farmer'), async (req: AuthenticatedRequest, res) => {
    try {
      const saleId = parsePositiveInt(req.params.id);
      if (!saleId) {
        res.status(400).json({ error: 'Invalid sale ID.' });
        return;
      }
      const sale = cancelSale(db, req.authUser!, saleId);
      res.json({ sale });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not cancel sale.',
      });
    }
  });

  // --- Feature 3: CropConnect Smart Invoices (Automated PDF) ---
  app.get('/api/invoices', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      // Idempotently ensure every finalized sale for this user has a Smart Invoice
      const userSales =
        req.authUser!.role === 'farmer'
          ? listSalesForFarmer(db, req.authUser!.id)
          : listSalesForBuyer(db, req.authUser!.id);
      for (const sale of userSales) {
        if (!sale.invoiceId) {
          await ensureInvoiceForSale(db, sale, { language: req.authUser!.preferredLanguage });
        }
      }
      const invoices = listInvoicesForUser(db, req.authUser!.id, req.authUser!.role);
      res.json({ invoices });
    } catch (error) {
      console.error('[CropConnect] Invoices list error:', error);
      res.status(500).json({ error: 'Failed to load invoices.' });
    }
  });

  app.get('/api/invoices/:id/download', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const invoiceId = parsePositiveInt(req.params.id);
      if (!invoiceId) {
        res.status(400).json({ error: 'Invalid invoice ID.' });
        return;
      }
      const language = req.query.lang
        ? parseLanguage(req.query.lang)
        : req.authUser!.preferredLanguage;
      const { buffer, filename } = await getInvoicePdfBufferForDownload(
        db,
        invoiceId,
        req.authUser!.id,
        language
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(buffer);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not download invoice PDF.';
      const status = msg.includes('not authorized') ? 403 : msg.includes('not found') ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // --- Feature 4: CropConnect Transaction Reports (Automated PDF) ---
  app.get('/api/reports/summary', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const periodType = parseReportPeriod(req.query.period);
      const startDate =
        typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
      const summary = getUserTransactionReportSummary(db, req.authUser!, {
        periodType,
        startDate,
        endDate,
      });
      res.json({ summary });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not compute transaction summary.',
      });
    }
  });

  app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const reports = listUserTransactionReports(db, req.authUser!.id);
      res.json({ reports });
    } catch (error) {
      console.error('[CropConnect] Reports list error:', error);
      res.status(500).json({ error: 'Failed to load generated reports.' });
    }
  });

  app.post('/api/reports/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const periodType = parseReportPeriod(body.periodType ?? body.period);
      const startDate = typeof body.startDate === 'string' ? body.startDate : undefined;
      const endDate = typeof body.endDate === 'string' ? body.endDate : undefined;
      const language = parseLanguage(body.language ?? req.authUser!.preferredLanguage);

      const { report, summary } = await generateAndStoreTransactionReport(db, req.authUser!, {
        periodType,
        startDate,
        endDate,
        language,
      });
      res.status(201).json({ report, summary });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not generate PDF report.',
      });
    }
  });

  app.get('/api/reports/:id/download', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const reportId = parsePositiveInt(req.params.id);
      if (!reportId) {
        res.status(400).json({ error: 'Invalid report ID.' });
        return;
      }
      const { buffer, filename } = await getReportPdfBufferForDownload(
        db,
        reportId,
        req.authUser!.id
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(buffer);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not download report PDF.';
      const status = msg.includes('not authorized') ? 403 : msg.includes('not found') ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // --- Feature 5: Gemini AI Transaction Intelligence ---
  app.post('/api/ai/explain-invoice', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const invoiceId = parsePositiveInt(req.body?.invoiceId);
      if (!invoiceId) {
        res.status(400).json({ error: 'Valid invoiceId is required.' });
        return;
      }
      const invoice = getInvoiceInternalById(db, invoiceId);
      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      if (invoice.farmerId !== req.authUser!.id && invoice.buyerId !== req.authUser!.id) {
        res.status(403).json({ error: 'You are not authorized to view this invoice.' });
        return;
      }
      const language = parseLanguage(req.body?.language ?? req.authUser!.preferredLanguage);
      const intelligence = await explainInvoiceWithAI({ invoice, language });
      res.json({ intelligence });
    } catch (error) {
      console.error('[CropConnect] Explain invoice AI error:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/explain-transactions', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const periodType = parseReportPeriod(body.periodType ?? body.period);
      const startDate = typeof body.startDate === 'string' ? body.startDate : undefined;
      const endDate = typeof body.endDate === 'string' ? body.endDate : undefined;
      const language = parseLanguage(body.language ?? req.authUser!.preferredLanguage);

      const summary = getUserTransactionReportSummary(db, req.authUser!, {
        periodType,
        startDate,
        endDate,
      });
      const intelligence = await explainTransactionsWithAI({ summary, language });
      res.json({ intelligence, summary });
    } catch (error) {
      console.error('[CropConnect] Explain transactions AI error:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Rewards & Feedback ---
  app.get('/api/rewards', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(getRewardsSummary(db, req.authUser!.id));
    } catch (error) {
      console.error('[CropConnect] Rewards fetch error:', error);
      res.status(500).json({ error: 'Failed to load rewards.' });
    }
  });

  app.post('/api/feedback', requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    try {
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (message.length < 3) {
        res.status(400).json({ error: 'Please share a short feedback message.' });
        return;
      }
      const entry = awardRewardPoints(db, {
        userId: req.authUser!.id,
        actionType: 'feedback',
        description: `Shared farmer feedback: "${message.slice(0, 80)}"`,
      });
      const summary = getRewardsSummary(db, req.authUser!.id);
      res.status(201).json({ reward: entry, summary });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Could not submit feedback.',
      });
    }
  });

  // --- Notifications ---
  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const notifications = listUserNotifications(db, req.authUser!.id);
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      res.json({ notifications, unreadCount });
    } catch (error) {
      console.error('[CropConnect] Notifications error:', error);
      res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    markNotificationRead(db, req.authUser!.id, id);
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    markAllNotificationsRead(db, req.authUser!.id);
    res.json({ ok: true });
  });

  // Never let unmatched /api/* requests fall through to Vite SPA HTML (<!doctype html>)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Express JSON error handler for /api/* (e.g. malformed JSON bodies, payload limits)
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api/')) {
        console.error('[CropConnect] API middleware error:', err);
        const message = err instanceof Error ? err.message : 'Unexpected server error.';
        res.status(400).json({ error: message });
        return;
      }
      next(err);
    }
  );

  // --- Vite Dev / Production Static Serving ---
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`[CropConnect] Server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[CropConnect] Failed to start server:', err);
  process.exit(1);
});
