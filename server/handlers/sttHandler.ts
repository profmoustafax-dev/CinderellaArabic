import { GoogleGenAI } from '@google/genai';

/**
 * Hardened Speech-to-Text Handler (`sttHandler.ts`)
 * Supports Arabic (ar) and English (en) mobile voice dictation for Project Cinderella.
 * - Tier 1 (if GROQ_API_KEY configured): Groq `whisper-large-v3-turbo` with verbose_json + `no_speech_prob >= 0.6` filter
 * - Tier 2 (if GEMINI_API_KEY configured): Gemini Interactions API (`gemini-3.5-flash-lite`) audio transcription
 * - Hallucination guard filters empty/silence subtitle tails cleanly
 */

const KNOWN_HALLUCINATION_TAILS = [
  'اشترك في القناة',
  'اشتركوا في القناة',
  'لا تنسوا الاشتراك',
  'ترجمة نانسي',
  'شكراً للمشاهدة',
  'شكرا للمشاهدة',
  'thank you for watching',
  'thanks for watching',
  'subscribe to',
  'subtitles by',
  'amara.org',
];

function cleanTranscript(raw: string): string {
  let text = raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';
  const lower = text.toLowerCase();
  for (const tail of KNOWN_HALLUCINATION_TAILS) {
    if (lower === tail || (lower.includes(tail) && text.length < tail.length + 18)) {
      return '';
    }
  }
  return text.slice(0, 600);
}

export interface SttHandlerResult {
  status: number;
  json: Record<string, unknown>;
}

async function transcribeWithGroq(params: {
  audioBuf: Buffer;
  mimeType: string;
  language: 'ar' | 'en';
  promptHint?: string;
}): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) throw new Error('GROQ_API_KEY not configured');

  const ext = params.mimeType.includes('wav')
    ? 'wav'
    : params.mimeType.includes('mp4') || params.mimeType.includes('m4a')
      ? 'm4a'
      : params.mimeType.includes('ogg')
        ? 'ogg'
        : 'webm';

  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.audioBuf)], { type: params.mimeType });
  form.append('file', blob, `voice.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('language', params.language);
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  if (params.promptHint?.trim()) {
    form.append('prompt', params.promptHint.trim().slice(0, 320));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: form,
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Groq Whisper HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }

    const data = (await res.json()) as {
      text?: string;
      segments?: Array<{ text?: string; no_speech_prob?: number }>;
    };

    if (Array.isArray(data.segments) && data.segments.length > 0) {
      const kept = data.segments
        .filter((seg) => typeof seg.no_speech_prob !== 'number' || seg.no_speech_prob < 0.6)
        .map((seg) => (seg.text || '').trim())
        .filter(Boolean);
      return cleanTranscript(kept.join(' '));
    }

    return cleanTranscript(data.text || '');
  } finally {
    clearTimeout(timer);
  }
}

async function transcribeWithGemini(params: {
  audioBase64: string;
  mimeType: string;
  language: 'ar' | 'en';
  promptHint?: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  const langPrompt =
    params.language === 'en'
      ? 'Transcribe the spoken English accurately. Output ONLY the exact transcript text with no commentary. If there is only silence or noise, output an empty string.'
      : 'انسخ الكلام العربي المسموع في الصوت بدقة تامة (بالعربية الفصحى أو العامية المصرية كما قيلت، مع مراعاة الهمزات الصحيحة). أخرج النص المسموع فقط بدون أي مقدمات أو تعليقات. لو الصوت صامت أخرج نصاً فارغاً.';

  const hint = params.promptHint?.trim()
    ? `\nContext terms hint: ${params.promptHint.trim().slice(0, 220)}`
    : '';

  const interaction = await ai.interactions.create({
    model: process.env.GEMINI_FAST_MODEL?.trim() || 'gemini-3.5-flash-lite',
    input: [
      { type: 'text', text: `${langPrompt}${hint}` },
      {
        type: 'audio',
        data: params.audioBase64,
        mime_type: params.mimeType,
      },
    ],
    store: false,
    stream: false,
  });

  return cleanTranscript(interaction.output_text || '');
}

export async function handleSttRequest(body: unknown): Promise<SttHandlerResult> {
  try {
    const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const rawBase64 = typeof payload.audioBase64 === 'string' ? payload.audioBase64.trim() : '';
    const mimeType =
      typeof payload.mimeType === 'string' && /^audio\/[a-z0-9.+-]+$/i.test(payload.mimeType.split(';')[0].trim())
        ? payload.mimeType.split(';')[0].trim().toLowerCase()
        : 'audio/webm';
    const language: 'ar' | 'en' = payload.language === 'en' ? 'en' : 'ar';
    const promptHint = typeof payload.promptHint === 'string' ? payload.promptHint.slice(0, 320) : undefined;

    if (!rawBase64 || rawBase64.length < 120) {
      return {
        status: 400,
        json: { code: 'INVALID_AUDIO', error: 'Audio recording is empty or too short.' },
      };
    }

    const cleanedB64 = rawBase64.replace(/^data:[^;]+;base64,/i, '');
    const audioBuf = Buffer.from(cleanedB64, 'base64');
    if (audioBuf.length < 400 || audioBuf.length > 6 * 1024 * 1024) {
      return {
        status: 400,
        json: { code: 'INVALID_AUDIO_SIZE', error: 'Audio clip size is out of allowed bounds.' },
      };
    }

    const errors: string[] = [];

    if (process.env.GROQ_API_KEY?.trim()) {
      try {
        const text = await transcribeWithGroq({ audioBuf, mimeType, language, promptHint });
        return { status: 200, json: { text, engine: 'groq-whisper' } };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    if (process.env.GEMINI_API_KEY?.trim()) {
      try {
        const text = await transcribeWithGemini({
          audioBase64: cleanedB64,
          mimeType,
          language,
          promptHint,
        });
        return { status: 200, json: { text, engine: 'gemini-audio' } };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    return {
      status: 200,
      json: {
        text: '',
        fallback: true,
        code: 'STT_UNAVAILABLE',
        reason: errors[errors.length - 1] || 'No STT provider configured',
      },
    };
  } catch (err) {
    return {
      status: 200,
      json: {
        text: '',
        fallback: true,
        code: 'STT_ERROR',
        reason: err instanceof Error ? err.message : 'STT failed',
      },
    };
  }
}
