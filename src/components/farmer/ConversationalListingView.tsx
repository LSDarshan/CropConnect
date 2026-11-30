import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Mic,
  Square,
  Volume2,
} from 'lucide-react';
import type { CommodityMarketSnapshot } from '../../../shared/types';
import {
  getLocalizedCropName,
  matchCommoditiesFromQuery,
  parsePricePerQuintal,
  parseQuantityToKg,
} from '../../../shared/cropNames';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { readJsonSafe } from '../../utils/api';
import { formatInr, formatIsoDate } from '../../utils/formatters';
import { CropIllustration } from '../shared/CropIllustration';
import type { FarmerSection } from './FarmerHome';

interface ConversationalListingViewProps {
  onBack: () => void;
  onNavigate: (section: FarmerSection) => void;
  onPublished: () => void;
}

type Step = 'crop' | 'quantity' | 'location' | 'price' | 'photo' | 'confirm' | 'done';

const POPULAR_CROPS = ['Tomato', 'Onion', 'Ragi(Finger Millet)', 'Paddy(Common)', 'Potato', 'Cotton'];
const QUICK_QUANTITIES = ['100 kg', '250 kg', '500 kg', '10 quintal'];

export function ConversationalListingView({
  onBack,
  onNavigate,
  onPublished,
}: ConversationalListingViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const voice = useVoiceIO(language);

  const [step, setStep] = useState<Step>('crop');
  const [cropName, setCropName] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [quantityKg, setQuantityKg] = useState<number>(0);
  const [quantityDisplay, setQuantityDisplay] = useState('');
  const [location, setLocation] = useState(
    user?.farmerProfile?.district || user?.farmerProfile?.village || ''
  );
  const [priceInput, setPriceInput] = useState('');
  const [expectedPrice, setExpectedPrice] = useState<number>(0);
  const [uploadedImage, setUploadedImage] = useState<{
    filePath: string;
    mimeType: string;
    fileSizeBytes: number;
  } | null>(null);

  const [marketReference, setMarketReference] = useState<CommodityMarketSnapshot | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Look up verified CSV price reference whenever crop name changes
  useEffect(() => {
    const matched = matchCommoditiesFromQuery(cropName);
    if (matched.length === 0) {
      setMarketReference(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/market-prices?q=${encodeURIComponent(matched[0])}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { commodities?: CommodityMarketSnapshot[] } | null) => {
        if (!cancelled && data?.commodities?.[0]) {
          setMarketReference(data.commodities[0]);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [cropName]);

  const currentQuestionText = (): string => {
    switch (step) {
      case 'crop':
        return t.stepCropQ;
      case 'quantity':
        return t.stepQuantityQ;
      case 'location':
        return t.stepLocationQ;
      case 'price':
        return t.stepPriceQ;
      case 'photo':
        return t.stepPhotoQ;
      case 'confirm':
        return t.reviewListingTitle;
      case 'done':
        return t.listingPublishedTitle;
    }
  };

  const handleVoiceAnswer = () => {
    if (voice.isRecording) {
      voice.stopRecording();
      return;
    }
    void voice.startRecording((transcript) => {
      setError(null);
      if (step === 'crop') {
        const matched = matchCommoditiesFromQuery(transcript);
        setCropName(matched[0] ? getLocalizedCropName(matched[0], 'en-IN') : transcript);
      } else if (step === 'quantity') {
        setQuantityInput(transcript);
      } else if (step === 'location') {
        setLocation(transcript);
      } else if (step === 'price') {
        setPriceInput(transcript);
      }
    });
  };

  const advanceFromCrop = (value?: string) => {
    const chosen = (value ?? cropName).trim();
    if (!chosen) {
      setError('Please speak, tap, or type the crop name.');
      return;
    }
    setCropName(chosen);
    setError(null);
    setStep('quantity');
  };

  const advanceFromQuantity = (value?: string) => {
    const raw = (value ?? quantityInput).trim();
    const parsed = parseQuantityToKg(raw);
    if (!parsed) {
      setError('Please enter a valid quantity, for example 500 kg or 5 quintals.');
      return;
    }
    setQuantityInput(raw);
    setQuantityKg(parsed.quantityKg);
    setQuantityDisplay(parsed.display);
    setError(null);
    setStep('location');
  };

  const advanceFromLocation = () => {
    if (!location.trim()) {
      setError('Please enter your village or district.');
      return;
    }
    setError(null);
    setStep('price');
  };

  const advanceFromPrice = () => {
    const parsed = parsePricePerQuintal(priceInput);
    if (!parsed) {
      setError('Please enter a valid expected price per quintal in rupees.');
      return;
    }
    setExpectedPrice(parsed);
    setError(null);
    setStep('photo');
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user || user.role !== 'farmer') {
      openAuthModal('farmer');
      return;
    }

    setUploadingPhoto(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await authFetch('/api/uploads/crop-image', {
        method: 'POST',
        body: formData,
      });
      const parsed = await readJsonSafe<{
        filePath?: string;
        mimeType?: string;
        fileSizeBytes?: number;
        error?: string;
      }>(res, 'Could not upload photo.');
      if (!parsed.ok || !parsed.data.filePath) {
        throw new Error(parsed.error || 'Could not upload photo.');
      }
      setUploadedImage({
        filePath: parsed.data.filePath,
        mimeType: parsed.data.mimeType || file.type,
        fileSizeBytes: parsed.data.fileSizeBytes || file.size,
      });
      setStep('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePublish = async () => {
    if (!user || user.role !== 'farmer') {
      openAuthModal('farmer');
      return;
    }

    setPublishing(true);
    setError(null);
    try {
      const res = await authFetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cropName,
          quantityKg,
          quantityDisplay,
          location,
          expectedPricePerQuintal: expectedPrice,
          image: uploadedImage,
        }),
      });
      const parsed = await readJsonSafe<{ error?: string }>(res, 'Could not publish crop listing.');
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Could not publish crop listing.');
      }
      setStep('done');
      onPublished();
      void voice.speakText(t.listingPublishedTitle, { language });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish listing.');
    } finally {
      setPublishing(false);
    }
  };

  const stepOrder: Step[] = ['crop', 'quantity', 'location', 'price', 'photo', 'confirm'];
  const currentStepIndex = stepOrder.indexOf(step);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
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

      <div className="mt-4">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t.sellTitle}</h1>
        <p className="mt-1 text-base text-slate-600">{t.sellSubtitle}</p>
      </div>

      {/* Step progress indicator */}
      {step !== 'done' && (
        <div className="mt-5 flex items-center gap-1.5" aria-label="Listing progress">
          {stepOrder.map((s, idx) => (
            <div
              key={s}
              className={`h-2 flex-1 rounded-full transition-colors ${
                idx <= currentStepIndex ? 'bg-emerald-700' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      )}

      {/* Conversational Prompt Bubble */}
      {step !== 'done' && (
        <div className="mt-6 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xl font-bold leading-snug text-emerald-950">
              {currentQuestionText()}
            </p>
            <button
              type="button"
              onClick={() => void voice.speakText(currentQuestionText())}
              aria-label={t.replayAudio}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-800 shadow-xs hover:bg-emerald-100"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Answered trail */}
          {currentStepIndex > 0 && step !== 'confirm' && (
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-emerald-200/70 pt-3 text-sm text-emerald-900">
              {cropName && (
                <span>
                  {t.cropLabel}: <strong>{cropName}</strong>
                </span>
              )}
              {quantityDisplay && currentStepIndex > 1 && (
                <span>
                  {t.quantityLabel}: <strong>{quantityDisplay}</strong>
                </span>
              )}
              {location && currentStepIndex > 2 && (
                <span>
                  {t.locationLabel}: <strong>{location}</strong>
                </span>
              )}
              {expectedPrice > 0 && currentStepIndex > 3 && (
                <span>
                  {t.expectedPriceLabel}:{' '}
                  <strong className="font-numeric">{formatInr(expectedPrice)}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(error || voice.voiceError) && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error || voice.voiceError}
        </div>
      )}

      {/* STEP 1: CROP */}
      {step === 'crop' && (
        <div className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {POPULAR_CROPS.map((comm) => {
              const display = getLocalizedCropName(comm, language);
              return (
                <button
                  key={comm}
                  type="button"
                  onClick={() => advanceFromCrop(getLocalizedCropName(comm, 'en-IN'))}
                  className="min-h-[56px] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-bold text-slate-900 transition-colors hover:border-emerald-500 hover:bg-emerald-50/50"
                >
                  {display}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2.5">
            <label htmlFor="sell-crop-input" className="sr-only">
              {t.cropLabel}
            </label>
            <input
              id="sell-crop-input"
              type="text"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              placeholder="Tomato, Ragi, Onion..."
              className="min-h-[52px] flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVoiceAnswer}
              aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
              className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl ${
                voice.isRecording ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {voice.isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => advanceFromCrop()}
            className="min-h-[52px] w-full rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900"
          >
            {t.nextBtn}
          </button>
        </div>
      )}

      {/* STEP 2: QUANTITY */}
      {step === 'quantity' && (
        <div className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {QUICK_QUANTITIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => advanceFromQuantity(q)}
                className="min-h-[52px] rounded-2xl border border-slate-200 bg-white px-3 text-base font-bold text-slate-900 hover:border-emerald-500 hover:bg-emerald-50/50"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex gap-2.5">
            <label htmlFor="sell-qty-input" className="sr-only">
              {t.quantityLabel}
            </label>
            <input
              id="sell-qty-input"
              type="text"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder="500 kg"
              className="min-h-[52px] flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVoiceAnswer}
              aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
              className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl ${
                voice.isRecording ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {voice.isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('crop')}
              className="min-h-[52px] rounded-xl border border-slate-300 px-5 text-base font-semibold text-slate-700"
            >
              {t.editDetailsBtn}
            </button>
            <button
              type="button"
              onClick={() => advanceFromQuantity()}
              className="min-h-[52px] flex-1 rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900"
            >
              {t.nextBtn}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: LOCATION */}
      {step === 'location' && (
        <div className="mt-6 space-y-5">
          <div className="flex gap-2.5">
            <label htmlFor="sell-location-input" className="sr-only">
              {t.locationLabel}
            </label>
            <input
              id="sell-location-input"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Mysuru, Mandya, Hubballi..."
              className="min-h-[52px] flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVoiceAnswer}
              aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
              className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl ${
                voice.isRecording ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {voice.isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('quantity')}
              className="min-h-[52px] rounded-xl border border-slate-300 px-5 text-base font-semibold text-slate-700"
            >
              {t.editDetailsBtn}
            </button>
            <button
              type="button"
              onClick={advanceFromLocation}
              className="min-h-[52px] flex-1 rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900"
            >
              {t.nextBtn}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: EXPECTED PRICE (with live verified CSV market reference) */}
      {step === 'price' && (
        <div className="mt-6 space-y-5">
          {marketReference && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">
                {t.marketReferenceHint} ({getLocalizedCropName(marketReference.commodity, language)})
              </p>
              <p className="mt-1">
                {t.modalPriceLabel}:{' '}
                <strong className="font-numeric text-emerald-900">
                  {marketReference.latestAvailableModalPrice !== null
                    ? formatInr(marketReference.latestAvailableModalPrice)
                    : t.notAvailable}
                </strong>
                {marketReference.latestAvailableModalPriceDate
                  ? ` (${formatIsoDate(marketReference.latestAvailableModalPriceDate)})`
                  : ''}
                {' · '}
                {t.mspLabel}:{' '}
                <strong className="font-numeric">
                  {marketReference.mspRsPerQuintal !== null
                    ? formatInr(marketReference.mspRsPerQuintal)
                    : t.notAvailable}
                </strong>
              </p>
            </div>
          )}

          <div className="flex gap-2.5">
            <label htmlFor="sell-price-input" className="sr-only">
              {t.expectedPriceLabel}
            </label>
            <input
              id="sell-price-input"
              type="text"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="2000"
              className="min-h-[52px] flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVoiceAnswer}
              aria-label={voice.isRecording ? t.stopRecording : t.tapToSpeak}
              className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl ${
                voice.isRecording ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {voice.isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('location')}
              className="min-h-[52px] rounded-xl border border-slate-300 px-5 text-base font-semibold text-slate-700"
            >
              {t.editDetailsBtn}
            </button>
            <button
              type="button"
              onClick={advanceFromPrice}
              className="min-h-[52px] flex-1 rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900"
            >
              {t.nextBtn}
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: PHOTO UPLOAD */}
      {step === 'photo' && (
        <div className="mt-6 space-y-4">
          <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-6 text-center transition-colors hover:bg-emerald-50">
            <Camera className="h-8 w-8 text-emerald-800" aria-hidden="true" />
            <span className="text-base font-bold text-emerald-950">
              {uploadingPhoto ? '...' : t.uploadPhotoBtn}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handlePhotoSelect(e)}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setStep('confirm')}
            className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-800 hover:bg-slate-50"
          >
            {t.skipPhotoBtn}
          </button>
        </div>
      )}

      {/* STEP 6: REVIEW & CONFIRM BEFORE PUBLISHING */}
      {step === 'confirm' && (
        <div className="mt-6 space-y-5">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
            <div className="h-44 w-full">
              <CropIllustration cropName={cropName} imageUrl={uploadedImage?.filePath} />
            </div>

            <dl className="grid grid-cols-2 gap-4 p-6">
              <div>
                <dt className="text-xs font-medium text-slate-500">{t.cropLabel}</dt>
                <dd className="mt-1 text-lg font-bold text-slate-900">{cropName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t.quantityLabel}</dt>
                <dd className="font-numeric mt-1 text-lg font-bold text-slate-900">
                  {quantityDisplay}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t.locationLabel}</dt>
                <dd className="mt-1 text-lg font-bold text-slate-900">{location}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t.expectedPriceLabel}</dt>
                <dd className="font-numeric mt-1 text-lg font-bold text-emerald-900">
                  {formatInr(expectedPrice)} / {t.perQuintal}
                </dd>
              </div>
            </dl>
          </div>

          {!user || user.role !== 'farmer' ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">{t.signInPromptFarmer}</p>
              <button
                type="button"
                onClick={() => openAuthModal('farmer')}
                className="mt-3 min-h-[48px] w-full rounded-xl bg-emerald-800 text-base font-bold text-white hover:bg-emerald-900"
              >
                {t.signIn} / {t.register}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublish()}
              className="min-h-[56px] w-full rounded-2xl bg-emerald-800 text-lg font-bold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60"
            >
              {t.confirmPublishBtn}
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStep('crop')}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              {t.editDetailsBtn}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              {t.cancelBtn}
            </button>
          </div>
        </div>
      )}

      {/* STEP 7: PUBLISHED SUCCESS */}
      {step === 'done' && (
        <div className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-700" aria-hidden="true" />
          <h2 className="mt-4 text-2xl font-bold text-emerald-950">{t.listingPublishedTitle}</h2>
          <p className="mt-2 text-base text-slate-700">{t.listingPublishedDesc}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => onNavigate('my-crops')}
              className="min-h-[52px] rounded-xl bg-emerald-800 px-6 text-base font-bold text-white hover:bg-emerald-900"
            >
              {t.viewMyCropsBtn}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[52px] rounded-xl border border-slate-300 bg-white px-6 text-base font-bold text-slate-800 hover:bg-slate-50"
            >
              {t.backHome}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
