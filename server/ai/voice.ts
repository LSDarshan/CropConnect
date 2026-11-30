import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { LanguageCode } from '../../shared/types.ts';
import { getGeminiBetaClient, getGeminiClient, withGeminiRetry } from './geminiClient.ts';

function languageName(lang: LanguageCode): string {
  if (lang === 'kn-IN') return 'Kannada (ಕನ್ನಡ)';
  if (lang === 'hi-IN') return 'Hindi (हिन्दी)';
  return 'Indian English';
}

function isQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota');
}

function isInvalidArgumentError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('400') || msg.includes('INVALID_ARGUMENT');
}

// Persistent + in-memory TTS cache so repeated greetings and crop price audio survive restarts
// without exhausting Free Tier daily requests.
const MAX_TTS_CACHE_ITEMS = 60;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();
const TTS_CACHE_DIR = path.resolve(process.cwd(), 'data', 'tts-cache');

function getDiskCachePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
  return path.join(TTS_CACHE_DIR, `${hash}.json`);
}

function readDiskTtsCache(cacheKey: string): { audioBase64: string; mimeType: string } | null {
  try {
    const filePath = getDiskCachePath(cacheKey);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as { audioBase64?: unknown; mimeType?: unknown };
    if (typeof parsed.audioBase64 === 'string' && parsed.audioBase64.length > 0) {
      return {
        audioBase64: parsed.audioBase64,
        mimeType: typeof parsed.mimeType === 'string' ? parsed.mimeType : 'audio/wav',
      };
    }
  } catch {
    // Ignore corrupted cache entry
  }
  return null;
}

function writeDiskTtsCache(
  cacheKey: string,
  value: { audioBase64: string; mimeType: string }
): void {
  try {
    if (!fs.existsSync(TTS_CACHE_DIR)) {
      fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(getDiskCachePath(cacheKey), JSON.stringify(value), 'utf8');
  } catch {
    // Non-fatal cache write failure
  }
}

// Track temporary quota cooldown per TTS model so we never spam exhausted endpoints
const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model) ?? 0;
  return Date.now() < until;
}

function markModelQuotaExhausted(model: string): void {
  // Back off for 15 minutes when daily/minute quota is reached
  modelCooldownUntil.set(model, Date.now() + 15 * 60 * 1000);
}

/**
 * Genuine multilingual Speech-to-Text via Gemini 3.5 Transcribe (`gemini-3.5-transcribe`).
 * Supports Kannada (kn-IN), Hindi (hi-IN), and English (en-IN).
 */
export async function transcribeFarmerAudio(input: {
  audioBuffer: Buffer;
  mimeType: string;
  language: LanguageCode;
}): Promise<string> {
  const ai = getGeminiClient();
  const base64Audio = input.audioBuffer.toString('base64');
  let normalizedMime = input.mimeType.split(';')[0].trim().toLowerCase() || 'audio/webm';
  if (normalizedMime === 'video/webm' || normalizedMime === 'application/octet-stream') {
    normalizedMime = 'audio/webm';
  }

  const promptText = `Transcribe this farmer's spoken audio accurately. Expected language is ${languageName(
    input.language
  )}, or transcribe in whichever of Kannada (ಕನ್ನಡ script), Hindi (हिन्दी Devanagari script), or English was actually spoken. Return ONLY the transcribed text in its native script without commentary or translation. If there is only background noise or silence with no speech, return an empty string.`;

  const models = ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await withGeminiRetry(
        () =>
          ai.models.generateContent({
            model,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: base64Audio,
                  },
                },
                { text: promptText },
              ],
            },
          }),
        1
      );
      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        throw new Error('Could not hear speech clearly. Please try speaking again.');
      }
      return transcript;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Could not hear speech clearly')) {
        throw err;
      }
      console.warn(
        `[CropConnect] Transcription model ${model} failed, trying fallback:`,
        msg.slice(0, 160)
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Could not transcribe audio right now. Please try again.');
}

export interface SpeechSynthesisResult {
  audioBase64: string | null;
  mimeType: string | null;
  fallback: 'none' | 'browser_tts';
  language: LanguageCode;
}

async function requestGeminiTts(
  model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
  cleanedText: string,
  styleHint: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const ai = getGeminiBetaClient();
  const voiceConfig = {
    responseModalities: ['AUDIO'] as string[],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: 'Kore',
        },
      },
    },
  };

  let response;
  try {
    response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanedText,
                speechMetadata: {
                  style: styleHint,
                },
              },
            ],
          },
        ],
        config: voiceConfig,
      })
    );
  } catch (primaryError) {
    // Only retry plain text without speechMetadata on 400 INVALID_ARGUMENT — never retry on 429 quota!
    if (!isInvalidArgumentError(primaryError)) {
      throw primaryError;
    }
    response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ text: cleanedText }],
          },
        ],
        config: voiceConfig,
      })
    );
  }

  const inlinePart = response.candidates?.[0]?.content?.parts?.find(
    (p) => p.inlineData?.data
  )?.inlineData;
  const base64Audio = inlinePart?.data;
  if (!base64Audio) {
    throw new Error('Speech synthesis did not return audio data.');
  }

  return {
    audioBase64: base64Audio,
    mimeType: inlinePart?.mimeType || 'audio/wav',
  };
}

/**
 * Genuine multilingual Text-to-Speech via Gemini TTS (`gemini-3.8-flash-lite-tts`, falling back
 * to `gemini-3.8-flash-tts` if Free Tier quota is reached) with memory + disk caching and a
 * server-side regional audio fallback (Kannada/Hindi/English MP3) when daily quota is exhausted.
 */
function splitTextIntoTtsChunks(text: string, maxLen = 175): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let current = '';

  const pushPiece = (piece: string) => {
    if (!piece) return;
    if (piece.length <= maxLen) {
      if (current && `${current} ${piece}`.length <= maxLen) {
        current = `${current} ${piece}`;
      } else {
        if (current) chunks.push(current);
        current = piece;
      }
      return;
    }

    const words = piece.split(' ');
    for (const word of words) {
      if (word.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        for (let i = 0; i < word.length; i += maxLen) {
          chunks.push(word.slice(i, i + maxLen));
        }
        continue;
      }
      if (current && `${current} ${word}`.length <= maxLen) {
        current = `${current} ${word}`;
      } else {
        if (current) chunks.push(current);
        current = word;
      }
    }
  };

  for (const s of sentences) {
    pushPiece(s.trim());
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeRegionalFallbackAudio(
  text: string,
  language: LanguageCode
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const tl = language === 'kn-IN' ? 'kn' : language === 'hi-IN' ? 'hi' : 'en-in';
  const chunks = splitTextIntoTtsChunks(text, 175).slice(0, 8);
  if (chunks.length === 0) return null;

  try {
    const buffers: Buffer[] = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
        tl
      )}&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Referer: 'https://translate.google.com/',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        return null;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('audio')) {
        return null;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) return null;
      buffers.push(buf);
    }

    const combined = Buffer.concat(buffers);
    if (combined.length === 0) return null;
    return {
      audioBase64: combined.toString('base64'),
      mimeType: 'audio/mpeg',
    };
  } catch (err) {
    console.warn(
      `[CropConnect] Regional TTS fallback failed (${language}):`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

export async function synthesizeFarmerSpeech(input: {
  text: string;
  language: LanguageCode;
}): Promise<SpeechSynthesisResult> {
  const cleanedText = input.text.replace(/[*#_`]/g, '').trim().slice(0, 1200);
  if (!cleanedText) {
    throw new Error('No text provided to read aloud.');
  }

  const cacheKey = `${input.language}:${cleanedText}`;
  const cached = ttsCache.get(cacheKey) ?? readDiskTtsCache(cacheKey);
  if (cached) {
    if (!ttsCache.has(cacheKey)) {
      ttsCache.set(cacheKey, cached);
    }
    return {
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      fallback: 'none',
      language: input.language,
    };
  }

  const styleHint =
    input.language === 'kn-IN'
      ? 'Warm, patient, clear Kannada voice speaking slowly and clearly in Kannada for a Karnataka farmer'
      : input.language === 'hi-IN'
        ? 'Warm, patient, clear Hindi voice speaking slowly and clearly in Hindi for an Indian farmer'
        : 'Warm, patient, clear Indian English voice speaking slowly and clearly for a farmer';

  const models: Array<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'> = [
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ];

  for (const model of models) {
    if (isModelCoolingDown(model)) {
      continue;
    }
    try {
      const result = await requestGeminiTts(model, cleanedText, styleHint);
      if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, result);
      writeDiskTtsCache(cacheKey, result);
      return {
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        fallback: 'none',
        language: input.language,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[CropConnect] TTS model ${model} failed (${input.language}):`, msg.slice(0, 180));
      if (isQuotaError(error)) {
        markModelQuotaExhausted(model);
        continue;
      }
      continue;
    }
  }

  // Server-side regional audio fallback so Kannada, Hindi, and English voice playback works
  // even when Gemini TTS daily quota is exhausted and the device lacks local regional voices.
  const regionalFallback = await synthesizeRegionalFallbackAudio(cleanedText, input.language);
  if (regionalFallback) {
    if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, regionalFallback);
    writeDiskTtsCache(cacheKey, regionalFallback);
    return {
      audioBase64: regionalFallback.audioBase64,
      mimeType: regionalFallback.mimeType,
      fallback: 'none',
      language: input.language,
    };
  }

  return {
    audioBase64: null,
    mimeType: null,
    fallback: 'browser_tts',
    language: input.language,
  };
}
