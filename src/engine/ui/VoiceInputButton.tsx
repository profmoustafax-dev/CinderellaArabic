import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { apiHeaders, apiUrl } from '../../lib/apiConfig';
import { playTapSfx } from '../audio/sfx';

/**
 * Mobile-Native `🎤 Speak` Voice Dictation Button (Lock B & Arabic-Native Widgets)
 * - Captures short mobile speech, trims leading/trailing silence via WebAudio RMS when available,
 *   and posts to `POST apiUrl('/api/stt')` with `language: "ar"` (default) and item-scoped `promptHint`.
 * - Falls back gracefully to browser SpeechRecognition (`ar-EG`) when offline or if MediaRecorder fails.
 * - ALWAYS inserts editable text into the bound field via `onTranscript(text)` so Cinderella can inspect/edit before submitting.
 */

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  language?: 'ar' | 'en';
  promptHint?: string;
  disabled?: boolean;
  compact?: boolean;
  ariaLabel?: string;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getBrowserSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/**
 * Client-side WebAudio RMS silence trim before upload so Whisper/Gemini doesn't hallucinate on dead air.
 */
async function trimSilenceIfPossible(blob: Blob): Promise<{ blob: Blob; mimeType: string; hasSpeech: boolean }> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { blob, mimeType: blob.type || 'audio/webm', hasSpeech: true };
    const ctx = new AudioCtx();
    try {
      const arrayBuf = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const channel = decoded.getChannelData(0);
      const sr = decoded.sampleRate;
      const frameSize = Math.max(160, Math.floor(sr * 0.02)); // 20ms frames
      const threshold = 0.012;

      let firstActive = -1;
      let lastActive = -1;
      for (let i = 0; i < channel.length; i += frameSize) {
        let sumSq = 0;
        const end = Math.min(channel.length, i + frameSize);
        for (let j = i; j < end; j++) {
          sumSq += channel[j] * channel[j];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, end - i));
        if (rms >= threshold) {
          if (firstActive === -1) firstActive = i;
          lastActive = end;
        }
      }

      if (firstActive === -1 || lastActive <= firstActive) {
        return { blob, mimeType: blob.type || 'audio/webm', hasSpeech: false };
      }

      const pad = Math.floor(sr * 0.15);
      const start = Math.max(0, firstActive - pad);
      const stop = Math.min(channel.length, lastActive + pad);
      const trimmed = channel.slice(start, stop);
      const wavBlob = encodeWavFromFloat32(trimmed, sr);
      return { blob: wavBlob, mimeType: 'audio/wav', hasSpeech: true };
    } finally {
      try {
        await ctx.close();
      } catch {}
    }
  } catch {
    return { blob, mimeType: blob.type || 'audio/webm', hasSpeech: true };
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  onTranscript,
  language = 'ar',
  promptHint,
  disabled = false,
  compact = false,
  ariaLabel = 'Speak answer',
}) => {
  const [status, setStatus] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);

  const cleanupMedia = () => {
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
      try {
        speechRecRef.current?.stop();
      } catch {}
    };
  }, []);

  const flashHint = (msg: string) => {
    setHintMsg(msg);
    window.setTimeout(() => setHintMsg(null), 3200);
  };

  const startBrowserFallback = () => {
    const Ctor = getBrowserSpeechRecognition();
    if (!Ctor) {
      flashHint('الميكروفون غير متاح هنا — اكتبي الإجابة بالكيبورد.');
      setStatus('idle');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = language === 'en' ? 'en-US' : 'ar-EG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) onTranscript(transcript);
        else flashHint('مسمعتش صوت واضح — جربي تاني.');
      };
      rec.onerror = () => {
        flashHint('تعذر التقاط الصوت — جربي تاني أو اكتبي بالكيبورد.');
        setStatus('idle');
      };
      rec.onend = () => {
        setStatus('idle');
        speechRecRef.current = null;
      };
      speechRecRef.current = rec;
      setStatus('recording');
      rec.start();
    } catch {
      flashHint('الميكروفون غير متاح — اكتبي الإجابة بالكيبورد.');
      setStatus('idle');
    }
  };

  const handleToggle = async () => {
    if (disabled || status === 'transcribing') return;
    playTapSfx();

    if (status === 'recording') {
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      } else if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {}
      }
      return;
    }

    if (!navigator.onLine || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      startBrowserFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeCandidate = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const rec = mimeCandidate ? new MediaRecorder(stream, { mimeType: mimeCandidate }) : new MediaRecorder(stream);
      recorderRef.current = rec;

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = async () => {
        const rawBlob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        cleanupMedia();

        if (rawBlob.size < 400) {
          setStatus('idle');
          flashHint('التسجيل قصير أوي — جربي تاني.');
          return;
        }

        setStatus('transcribing');
        try {
          const { blob, mimeType, hasSpeech } = await trimSilenceIfPossible(rawBlob);
          if (!hasSpeech) {
            setStatus('idle');
            flashHint('مسمعتش صوت واضح — قربي من الميكروفون وجربي تاني.');
            return;
          }

          const audioBase64 = await blobToBase64(blob);
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 18000);
          const res = await fetch(apiUrl('/api/stt'), {
            method: 'POST',
            headers: apiHeaders(),
            signal: controller.signal,
            body: JSON.stringify({
              audioBase64,
              mimeType,
              language,
              promptHint,
            }),
          });
          window.clearTimeout(timer);

          if (res.ok) {
            const data = (await res.json()) as { text?: string; fallback?: boolean };
            if (data.text && data.text.trim()) {
              onTranscript(data.text.trim());
              setStatus('idle');
              return;
            }
          }
          flashHint('مسمعتش كلام واضح — جربي تاني أو اكتبي الإجابة.');
        } catch {
          flashHint('مشكلة بسيطة في تحويل الصوت — اكتبي الإجابة بالكيبورد.');
        } finally {
          setStatus('idle');
        }
      };

      setStatus('recording');
      rec.start();
      // Auto-stop after 18s to keep audio payloads small and crisp
      autoStopTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, 18000);
    } catch {
      cleanupMedia();
      startBrowserFallback();
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1 shrink-0" dir="ltr">
      <button
        type="button"
        disabled={disabled || status === 'transcribing'}
        onClick={() => void handleToggle()}
        aria-label={ariaLabel}
        data-guide="دوسي هنا وقولي إجابتك بصوتك بالعربي، هتتكتب قدامك وتراجعيها قبل التأكيد"
        className={`min-h-[42px] ${compact ? 'px-2.5' : 'px-3'} rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 tap-tactile shrink-0 ${
          status === 'recording'
            ? 'bg-[#EF4444] text-white border-transparent animate-pulse'
            : status === 'transcribing'
              ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] border-[var(--brand-primary)]/30'
              : 'bg-[var(--bg-subtle)] text-[var(--brand-primary)] border-[var(--brand-primary)]/30 hover:bg-[var(--brand-primary-soft)]'
        }`}
      >
        {status === 'transcribing' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : status === 'recording' ? (
          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
        ) : (
          <Mic className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>
          {status === 'recording' ? 'Stop' : status === 'transcribing' ? '...' : 'Speak'}
        </span>
      </button>
      {hintMsg && (
        <span dir="rtl" className="text-[10.5px] font-semibold text-[var(--state-retry)] max-w-[200px] text-end">
          {hintMsg}
        </span>
      )}
    </div>
  );
};
