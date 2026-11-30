import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../../shared/types';
import { readJsonSafe } from '../utils/api';

export interface UseVoiceIOResult {
  isRecording: boolean;
  isTranscribing: boolean;
  isSpeaking: boolean;
  isGeneratingAudio: boolean;
  voiceError: string | null;
  hasLastAudio: boolean;
  startRecording: (onTranscript: (text: string) => void) => Promise<void>;
  stopRecording: () => void;
  speakText: (
    text: string,
    options?: { language?: LanguageCode; onComplete?: () => void }
  ) => Promise<void>;
  replayAudio: () => void;
  stopAudio: () => void;
  clearVoiceError: () => void;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getBrowserSpeechRecognition(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function detectTextLanguage(text: string, fallbackLang: LanguageCode): LanguageCode {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  return fallbackLang;
}

function pickBestBrowserVoice(lang: LanguageCode): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const lower = lang.toLowerCase();
  const prefix = lower.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === lower) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ??
    voices.find((v) => v.lang.toLowerCase() === prefix) ??
    null
  );
}

function voiceUnavailableMessage(lang: LanguageCode): string {
  if (lang === 'kn-IN') {
    return 'ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಪ್ಲೇಬ್ಯಾಕ್ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಪರದೆಯ ಮೇಲಿನ ಕನ್ನಡ ಮಾಹಿತಿಯನ್ನು ಓದಿ ಅಥವಾ ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.';
  }
  if (lang === 'hi-IN') {
    return 'इस डिवाइस पर हिन्दी आवाज़ अभी उपलब्ध नहीं है। कृपया स्क्रीन पर हिन्दी जानकारी पढ़ें या थोड़ी देर बाद प्रयास करें।';
  }
  return 'Voice audio is temporarily unavailable on this browser. Please read the on-screen summary.';
}

/**
 * Multilingual Voice Agent I/O hook for Kannada (kn-IN), Hindi (hi-IN), and English (en-IN).
 * - Speech-to-Text: MediaRecorder -> /api/voice/transcribe (gemini-3.5-transcribe), with Web Speech fallback.
 * - Text-to-Speech: /api/voice/speak (gemini-3.8-flash-lite-tts WAV), with native regional speechSynthesis fallback.
 */
export function useVoiceIO(language: LanguageCode): UseVoiceIOResult {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [hasLastAudio, setHasLastAudio] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const lastAudioUrlRef = useRef<string | null>(null);
  const lastSpokenTextRef = useRef<string>('');
  const lastSpokenLangRef = useRef<LanguageCode>(language);

  // Pre-warm browser voices list so regional Kannada/Hindi/English fallback is ready immediately
  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const cleanupMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMediaStream();
      stopAudio();
      if (lastAudioUrlRef.current) {
        URL.revokeObjectURL(lastAudioUrlRef.current);
      }
    };
  }, [cleanupMediaStream, stopAudio]);

  const startRecording = useCallback(
    async (onTranscript: (text: string) => void) => {
      setVoiceError(null);
      stopAudio();

      // Prefer genuine microphone recording + server-side Gemini 3.5 Transcribe (supports Kannada, Hindi, English accurately)
      if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamRef.current = stream;

          const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm')
              ? 'audio/webm'
              : MediaRecorder.isTypeSupported('audio/mp4')
                ? 'audio/mp4'
                : '';

          const recorder = preferredMime
            ? new MediaRecorder(stream, { mimeType: preferredMime })
            : new MediaRecorder(stream);

          audioChunksRef.current = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) {
              audioChunksRef.current.push(ev.data);
            }
          };

          recorder.onstop = async () => {
            cleanupMediaStream();
            setIsRecording(false);

            const blob = new Blob(audioChunksRef.current, {
              type: recorder.mimeType || 'audio/webm',
            });
            if (blob.size < 350) {
              setVoiceError('Recording was too short. Please hold and speak clearly, then tap Stop.');
              return;
            }

            setIsTranscribing(true);
            try {
              const formData = new FormData();
              formData.append('audio', blob, 'speech.webm');
              formData.append('language', language);

              const res = await fetch('/api/voice/transcribe', {
                method: 'POST',
                body: formData,
              });
              const parsed = await readJsonSafe<{ transcript?: string; error?: string }>(
                res,
                'Could not understand the recording right now. Please try again or type below.'
              );
              if (!parsed.ok || !parsed.data.transcript) {
                throw new Error(
                  parsed.error || 'Could not understand the recording. Please try speaking again.'
                );
              }
              onTranscript(parsed.data.transcript);
            } catch (err) {
              setVoiceError(
                err instanceof Error
                  ? err.message
                  : 'Speech recognition failed. You can type your question below.'
              );
            } finally {
              setIsTranscribing(false);
            }
          };

          mediaRecorderRef.current = recorder;
          recorder.start(250);
          setIsRecording(true);
          return;
        } catch (err) {
          cleanupMediaStream();
          const msg = err instanceof Error ? err.message : '';
          if (/denied|notallowed|permission/i.test(msg)) {
            setVoiceError(
              'Microphone permission was denied. Please allow microphone access or type below.'
            );
            return;
          }
          // Fall through to browser Web Speech API if MediaRecorder failed
        }
      }

      // Secondary fallback: Browser Web Speech API (supports kn-IN, hi-IN, en-IN in Chromium/Android)
      const SpeechRec = getBrowserSpeechRecognition();
      if (!SpeechRec) {
        setVoiceError(
          'Microphone recording is not supported in this browser. Please type your question below.'
        );
        return;
      }

      try {
        const rec = new SpeechRec();
        rec.lang = language;
        rec.interimResults = false;
        rec.continuous = false;
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript?.trim();
          if (transcript) {
            onTranscript(transcript);
          }
        };
        rec.onerror = () => {
          setVoiceError('Could not capture voice. Please try again or type below.');
          setIsRecording(false);
        };
        rec.onend = () => {
          setIsRecording(false);
        };

        speechRecRef.current = rec;
        rec.start();
        setIsRecording(true);
      } catch {
        setVoiceError('Unable to start speech recognition. Please type below.');
        setIsRecording(false);
      }
    },
    [cleanupMediaStream, language, stopAudio]
  );

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (speechRecRef.current) {
      speechRecRef.current.stop();
      speechRecRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string, targetLang: LanguageCode, onComplete?: () => void) => {
      if (!('speechSynthesis' in window)) {
        setVoiceError(voiceUnavailableMessage(targetLang));
        onComplete?.();
        return;
      }
      window.speechSynthesis.cancel();
      const chosenVoice = pickBestBrowserVoice(targetLang);
      if (!chosenVoice && targetLang !== 'en-IN') {
        // Never use an English system voice to read Kannada or Hindi text
        setVoiceError(voiceUnavailableMessage(targetLang));
        onComplete?.();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = 0.92;
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        onComplete?.();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setVoiceError(voiceUnavailableMessage(targetLang));
      };
      window.speechSynthesis.speak(utterance);
      setHasLastAudio(true);
    },
    []
  );

  const speakText = useCallback(
    async (text: string, options?: { language?: LanguageCode; onComplete?: () => void }) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const targetLang = detectTextLanguage(cleaned, options?.language ?? language);

      stopAudio();
      lastSpokenTextRef.current = cleaned;
      lastSpokenLangRef.current = targetLang;
      setIsGeneratingAudio(true);
      setVoiceError(null);

      try {
        const res = await fetch('/api/voice/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleaned, language: targetLang }),
        });

        const parsed = await readJsonSafe<{
          audioBase64?: string | null;
          mimeType?: string | null;
          fallback?: 'none' | 'browser_tts';
        }>(res, 'Voice audio unavailable');

        if (!parsed.ok || parsed.data.fallback === 'browser_tts' || !parsed.data.audioBase64) {
          speakWithBrowserFallback(cleaned, targetLang, options?.onComplete);
          return;
        }

        // Convert base64 WAV returned by Gemini TTS into playable Blob URL
        const binary = window.atob(parsed.data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: parsed.data.mimeType || 'audio/wav' });
        if (lastAudioUrlRef.current) {
          URL.revokeObjectURL(lastAudioUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        lastAudioUrlRef.current = url;
        setHasLastAudio(true);

        const audio = new Audio(url);
        audioElRef.current = audio;
        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => {
          setIsSpeaking(false);
          options?.onComplete?.();
        };
        audio.onerror = () => {
          setIsSpeaking(false);
        };
        await audio.play();
      } catch {
        // Seamless fallback to browser regional Kannada / Hindi / English speechSynthesis
        speakWithBrowserFallback(cleaned, targetLang, options?.onComplete);
      } finally {
        setIsGeneratingAudio(false);
      }
    },
    [language, speakWithBrowserFallback, stopAudio]
  );

  const replayAudio = useCallback(() => {
    stopAudio();
    if (lastAudioUrlRef.current) {
      const audio = new Audio(lastAudioUrlRef.current);
      audioElRef.current = audio;
      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      void audio.play().catch(() => {
        if (lastSpokenTextRef.current) {
          speakWithBrowserFallback(lastSpokenTextRef.current, lastSpokenLangRef.current);
        }
      });
      return;
    }
    if (lastSpokenTextRef.current) {
      speakWithBrowserFallback(lastSpokenTextRef.current, lastSpokenLangRef.current);
    }
  }, [speakWithBrowserFallback, stopAudio]);

  return {
    isRecording,
    isTranscribing,
    isSpeaking,
    isGeneratingAudio,
    voiceError,
    hasLastAudio,
    startRecording,
    stopRecording,
    speakText,
    replayAudio,
    stopAudio,
    clearVoiceError: () => setVoiceError(null),
  };
}
