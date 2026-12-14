import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseIntEnv(raw: string | undefined, fallback: number, min: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min) return fallback;
  return parsed;
}

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEMO_DAILY_LIMIT = 3;
const SUGGEST_DAILY_LIMIT = 6;
const TEST_DAILY_LIMIT = 5;
const GLOBAL_DAILY_LIMIT = parseIntEnv(process.env.GLOBAL_DAILY_LIMIT, 100, 0);
const TRUST_PROXY_HOPS = parseIntEnv(process.env.TRUST_PROXY_HOPS, 1, 0);

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

interface DailyUsageEntry {
  dateKey: string;
  count: number;
}

interface QuotaReservation {
  refund: () => void;
}

const demoAnalyzeUsage = new Map<string, DailyUsageEntry>();
const demoSuggestUsage = new Map<string, DailyUsageEntry>();
const demoTestUsage = new Map<string, DailyUsageEntry>();
const globalDemoUsage = new Map<string, DailyUsageEntry>();
const GLOBAL_KEY = '__global__';

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getNextUtcMidnightMs(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getUsageCount(store: Map<string, DailyUsageEntry>, ip: string): number {
  const today = getUtcDateKey();
  const entry = store.get(ip);
  if (!entry || entry.dateKey !== today) {
    return 0;
  }
  return entry.count;
}

function incrementUsageCount(
  store: Map<string, DailyUsageEntry>,
  ip: string,
  today = getUtcDateKey()
): number {
  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (v.dateKey !== today) store.delete(k);
    }
  }
  const entry = store.get(ip);
  const current = entry && entry.dateKey === today ? entry.count : 0;
  const next = current + 1;
  store.set(ip, { dateKey: today, count: next });
  return next;
}

function decrementUsageCount(
  store: Map<string, DailyUsageEntry>,
  ip: string,
  today: string
): void {
  const entry = store.get(ip);
  if (!entry || entry.dateKey !== today || entry.count <= 0) {
    return;
  }
  store.set(ip, { dateKey: today, count: entry.count - 1 });
}

function tryReserveDailyQuotas(
  store: Map<string, DailyUsageEntry>,
  ip: string,
  ipLimit: number
):
  | { ok: true; reservation: QuotaReservation }
  | { ok: false; reason: 'global' | 'ip' } {
  const today = getUtcDateKey();
  const globalEntry = globalDemoUsage.get(GLOBAL_KEY);
  const globalCount =
    globalEntry && globalEntry.dateKey === today ? globalEntry.count : 0;
  if (globalCount >= GLOBAL_DAILY_LIMIT) {
    return { ok: false, reason: 'global' };
  }

  const ipEntry = store.get(ip);
  const ipCount = ipEntry && ipEntry.dateKey === today ? ipEntry.count : 0;
  if (ipCount >= ipLimit) {
    return { ok: false, reason: 'ip' };
  }

  incrementUsageCount(globalDemoUsage, GLOBAL_KEY, today);
  incrementUsageCount(store, ip, today);

  let refunded = false;
  return {
    ok: true,
    reservation: {
      refund: () => {
        if (refunded) return;
        refunded = true;
        decrementUsageCount(store, ip, today);
      },
    },
  };
}

function getDemoQuotaStatus(ip: string) {
  const ipUsed = getUsageCount(demoAnalyzeUsage, ip);
  const globalUsed = getUsageCount(globalDemoUsage, GLOBAL_KEY);
  const ipRemaining = Math.max(0, DEMO_DAILY_LIMIT - ipUsed);
  const globalRemaining = Math.max(0, GLOBAL_DAILY_LIMIT - globalUsed);
  return {
    limit: DEMO_DAILY_LIMIT,
    remaining: Math.min(ipRemaining, globalRemaining),
    resetAt: getNextUtcMidnightMs(),
  };
}

function extractUserApiKey(req: Request): string | null {
  const raw = req.header('x-gemini-api-key');
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256) return null;
  return trimmed;
}

const SYSTEM_INSTRUCTION = `You are DILEMMA SLAYER, an objective strategic decision analyst.
Analyze the user's decision across ALL provided options (whether 2, 3, or more options).
First, generate 5 decision criteria specifically tailored to the user's question, each with a concise label and a priority weight from 1 to 10 reflecting what matters most for this specific dilemma.
Then evaluate every option in the exact order provided, returning scores (1-10) aligned 1-to-1 with those 5 criteria, plus pros, cons, SWOT, devil's advocate, 10/10/10 time-horizon projections for every option, cognitive biases, reversibility, and a creative hybrid option.
Return concise, concrete plain-text strategic analysis matching the JSON schema.`;

const SWOT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    S: { type: Type.ARRAY, items: { type: Type.STRING } },
    W: { type: Type.ARRAY, items: { type: Type.STRING } },
    O: { type: Type.ARRAY, items: { type: Type.STRING } },
    T: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['S', 'W', 'O', 'T'],
};

const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    criteria: {
      type: Type.ARRAY,
      description: 'Exactly 5 decision criteria tailored to the question with priority weights 1-10.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Short criterion name (2-4 words)' },
          weight: { type: Type.INTEGER, description: 'Priority weight 1-10 for this question' },
        },
        required: ['label', 'weight'],
      },
    },
    options: {
      type: Type.ARRAY,
      description: 'One analysis object per input option in the exact same order.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          scores: {
            type: Type.ARRAY,
            description: '5 integer scores (1-10), one per criterion in criteria[] in the same order.',
            items: { type: Type.INTEGER },
          },
          pros: { type: Type.ARRAY, items: { type: Type.STRING } },
          cons: { type: Type.ARRAY, items: { type: Type.STRING } },
          swot: SWOT_SCHEMA,
          devilsAdvocate: { type: Type.STRING },
        },
        required: ['label', 'scores', 'pros', 'cons', 'swot', 'devilsAdvocate'],
      },
    },
    reversibility: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: 'Short label like "2-WAY DOOR (REVERSIBLE)" or "1-WAY DOOR (HIGH STAKES)"',
        },
        pct: { type: Type.INTEGER, description: 'Reversibility percentage 0-100' },
        desc: { type: Type.STRING },
      },
      required: ['type', 'pct', 'desc'],
    },
    biases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          tip: { type: Type.STRING },
        },
        required: ['name', 'tip'],
      },
    },
    hybridOption: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        desc: { type: Type.STRING },
      },
      required: ['title', 'desc'],
    },
    timeMachine: {
      type: Type.ARRAY,
      description: '3 time horizons: 10 DAYS, 10 MONTHS, 10 YEARS.',
      items: {
        type: Type.OBJECT,
        properties: {
          horizon: { type: Type.STRING },
          optionResults: {
            type: Type.ARRAY,
            description: 'One entry per input option in exact input order.',
            items: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER, description: '0-100 outlook score' },
                note: { type: Type.STRING },
              },
              required: ['score', 'note'],
            },
          },
        },
        required: ['horizon', 'optionResults'],
      },
    },
    lenses: {
      type: Type.OBJECT,
      properties: {
        pragmatist: { type: Type.STRING },
        risktaker: { type: Type.STRING },
        minimalist: { type: Type.STRING },
      },
      required: ['pragmatist', 'risktaker', 'minimalist'],
    },
    premortem: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    verdictSummary: { type: Type.STRING },
    nextStepHint: { type: Type.STRING },
  },
  required: [
    'criteria',
    'options',
    'reversibility',
    'biases',
    'hybridOption',
    'timeMachine',
    'lenses',
    'premortem',
  ],
};

function createGeminiClient(userKey?: string | null): { ai: GoogleGenAI; usingUserKey: boolean } | null {
  const trimmedUserKey = userKey?.trim();
  const serverKey = process.env.GEMINI_API_KEY?.trim();
  const effectiveKey = trimmedUserKey || serverKey;
  if (!effectiveKey) return null;

  return {
    ai: new GoogleGenAI({
      apiKey: effectiveKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }),
    usingUserKey: Boolean(trimmedUserKey),
  };
}

function classifyGeminiError(
  err: unknown,
  model: string,
  usingUserKey = false
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('400')) {
    return {
      status: 400,
      message: usingUserKey
        ? 'Your Gemini API key appears invalid (400). Check it in Engine Settings or read the API Guide.'
        : 'Server Gemini API key appears invalid (400). Add your own free key in Engine Settings or switch to Offline Heuristic.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: usingUserKey
        ? 'Permission denied (403) for your Gemini API key. Ensure the Generative Language API is enabled.'
        : 'Server key permission denied (403). Add your own Gemini API key in Engine Settings or switch to Offline Heuristic.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message: usingUserKey
        ? 'Your Gemini API key hit its rate limit or quota (429). Wait a moment and retry.'
        : 'Shared Gemini quota reached (429). Add your own free Gemini API key for unlimited use, or switch to Offline Heuristic.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: `Model "${model}" was not found (404). Try switching to gemini-3.5-flash-lite or gemini-4-hydrogen.`,
    };
  }
  if (lower.includes('timed out') || lower.includes('abort')) {
    return {
      status: 504,
      message: 'Gemini request timed out or was cancelled.',
    };
  }
  return {
    status: 502,
    message: 'Upstream Gemini request failed.',
  };
}

function isRetryable(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('429') || msg.includes('503') || msg.includes('resource_exhausted') || msg.includes('unavailable');
}

async function withRetryAndTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  maxRetries: number,
  signal: AbortSignal
): Promise<T> {
  let attempt = 0;
  while (true) {
    if (signal.aborted) {
      throw new Error('Request aborted by client.');
    }

    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new Error('Request timed out.')), timeoutMs);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error('Request aborted by client.'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });

    try {
      return await Promise.race([fn(), timeoutPromise]);
    } catch (err) {
      if (signal.aborted || attempt >= maxRetries || !isRetryable(err)) {
        throw err;
      }
      const backoffMs = 600 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, backoffMs);
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new Error('Request aborted by client.'));
          },
          { once: true }
        );
      });
    }
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeStringArray(val: unknown, fallback: string[]): string[] {
  if (!Array.isArray(val) || val.length === 0) return fallback;
  const cleaned = val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, 8);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeProConItems(val: unknown, fallback: string[]) {
  const strings = normalizeStringArray(val, fallback);
  return strings.map((text, idx) => ({
    text,
    weight: (idx === 0 ? 3 : 2) as 1 | 2 | 3,
  }));
}

async function startServer() {
  const app = express();
  app.set('trust proxy', TRUST_PROXY_HOPS);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/gemini/status', (req: Request, res: Response) => {
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const quota = getDemoQuotaStatus(getClientIp(req));
    res.json({
      configured,
      defaultModel: DEFAULT_MODEL,
      demoLimit: quota.limit,
      demoRemaining: quota.remaining,
      demoResetAt: quota.resetAt,
    });
  });

  app.post('/api/gemini/test', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const requestedModel =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : DEFAULT_MODEL;

    const userKey = extractUserApiKey(req);
    const clientInfo = createGeminiClient(userKey);
    if (!clientInfo) {
      res.status(503).json({
        ok: false,
        message: 'No Gemini API key available. Add your own key above or configure the server key.',
        latencyMs: 0,
      });
      return;
    }

    const ip = getClientIp(req);
    let reservation: QuotaReservation | null = null;
    if (!clientInfo.usingUserKey) {
      const reserved = tryReserveDailyQuotas(demoTestUsage, ip, TEST_DAILY_LIMIT);
      if (!reserved.ok) {
        res.status(429).json({
          ok: false,
          message:
            reserved.reason === 'global'
              ? `Global daily free demo limit reached (${GLOBAL_DAILY_LIMIT}/day). Add your own Gemini API key to test unlimited.`
              : `Daily demo connection test limit reached (${TEST_DAILY_LIMIT}/day). Add your own Gemini API key to test unlimited.`,
          latencyMs: 0,
        });
        return;
      }
      reservation = reserved.reservation;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        controller.abort();
      }
    });

    const start = Date.now();
    try {
      const response = await withRetryAndTimeout(
        () =>
          clientInfo.ai.models.generateContent({
            model: requestedModel,
            contents: 'Reply with the single JSON object {"status":"ok"}.',
            config: {
              responseMimeType: 'application/json',
              ...(requestedModel === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  status: { type: Type.STRING },
                },
                required: ['status'],
              },
            },
          }),
        20000,
        1,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      const latencyMs = Date.now() - start;
      if (!response.text) {
        reservation?.refund();
        res.status(502).json({
          ok: false,
          message: 'Received an empty response from Gemini.',
          latencyMs,
        });
        return;
      }

      res.json({
        ok: true,
        message: clientInfo.usingUserKey
          ? `Your key connected to ${requestedModel} (${latencyMs}ms). Unlimited analyses unlocked!`
          : `Connected to shared demo ${requestedModel} (${latencyMs}ms).`,
        latencyMs,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      reservation?.refund();
      const latencyMs = Date.now() - start;
      const { status, message } = classifyGeminiError(
        err,
        requestedModel,
        clientInfo.usingUserKey
      );
      res.status(status).json({ ok: false, message, latencyMs });
    }
  });

  app.post('/api/gemini/suggest-options', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const dilemma = typeof body.dilemma === 'string' ? body.dilemma.trim().slice(0, 2000) : '';
    const replaceAuto = Boolean(body.replaceAuto);
    const rawExisting = Array.isArray(body.existingOptions) ? body.existingOptions : [];
    const nonEmptyExisting = rawExisting
      .filter((o): o is string => typeof o === 'string')
      .map((o) => o.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 6);

    if (dilemma.length < 5) {
      res.status(400).json({
        error: 'Enter a decision question first so options can be generated.',
      });
      return;
    }

    const model =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : DEFAULT_MODEL;

    const userKey = extractUserApiKey(req);
    const clientInfo = createGeminiClient(userKey);
    if (!clientInfo) {
      res.status(503).json({
        error:
          'Server demo key is not configured. Add your own Gemini API key in Engine Settings or switch to Offline Heuristic.',
      });
      return;
    }

    const ip = getClientIp(req);
    let reservation: QuotaReservation | null = null;
    if (!clientInfo.usingUserKey) {
      const reserved = tryReserveDailyQuotas(demoSuggestUsage, ip, SUGGEST_DAILY_LIMIT);
      if (!reserved.ok) {
        res.status(429).json({
          error:
            reserved.reason === 'global'
              ? `Global daily free demo limit reached (${GLOBAL_DAILY_LIMIT}/day). Add your own Gemini API key for unlimited use, or switch to Offline Heuristic.`
              : `Daily demo auto-fill limit reached (${SUGGEST_DAILY_LIMIT}/day). Enter options manually, add your own Gemini API key for unlimited use, or switch to Offline Heuristic.`,
          code: 'DEMO_SUGGEST_QUOTA_EXCEEDED',
          quota: getDemoQuotaStatus(ip),
        });
        return;
      }
      reservation = reserved.reservation;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        controller.abort();
      }
    });

    const isFreshMode = replaceAuto || nonEmptyExisting.length === 0;
    const promptPayload = JSON.stringify(
      {
        dilemma,
        mode: isFreshMode ? 'generate_from_question' : 'expand_existing_options',
        existingOptions: isFreshMode ? [] : nonEmptyExisting,
      },
      null,
      2
    );

    const suggestSystemInstruction = isFreshMode
      ? `Extract or generate concise decision options for the user's dilemma question.
If the question explicitly mentions 2 to 5 choices (e.g. "X vs Y", "A, B, or C"), extract each choice cleanly as a short label (2-7 words each).
If the question is open-ended or mentions only 1 choice, generate 3 to 4 distinct, realistic, actionable options tailored to the dilemma.
Always return between 2 and 5 concise plain-text option labels.`
      : `The user already listed some options for their dilemma and wants 1 to 2 additional distinct option boxes based on the question (e.g., an overlooked alternative, hybrid path, or smart middle ground).
Return only NEW complementary option labels (2-7 words each) that do NOT duplicate any existingOptions.`;

    try {
      const response = await withRetryAndTimeout(
        () =>
          clientInfo.ai.models.generateContent({
            model,
            contents: promptPayload,
            config: {
              systemInstruction: suggestSystemInstruction,
              responseMimeType: 'application/json',
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  options: {
                    type: Type.ARRAY,
                    description: 'Concise distinct decision option labels.',
                    items: { type: Type.STRING },
                  },
                },
                required: ['options'],
              },
            },
          }),
        25000,
        1,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        reservation?.refund();
        res.status(502).json({ error: 'Gemini returned an empty options list.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { options?: unknown } | null;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.options)) {
        reservation?.refund();
        res.status(502).json({ error: 'Gemini returned an invalid options payload.' });
        return;
      }
      const generated = Array.isArray(parsed.options)
        ? parsed.options
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((s) => s.trim().slice(0, 120))
        : [];

      const seen = new Set<string>();
      const finalOptions: string[] = [];

      if (!isFreshMode) {
        for (const existing of nonEmptyExisting) {
          const key = existing.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            finalOptions.push(existing);
          }
        }
      }

      for (const candidate of generated) {
        if (finalOptions.length >= 6) break;
        const key = candidate.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          finalOptions.push(candidate);
        }
      }

      if (finalOptions.length < 2) {
        reservation?.refund();
        res.status(502).json({
          error: 'Could not extract enough distinct options from that question.',
        });
        return;
      }

      res.json({
        options: finalOptions.slice(0, isFreshMode ? 5 : 6),
        usedUserKey: clientInfo.usingUserKey,
        quota: getDemoQuotaStatus(ip),
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      reservation?.refund();
      const { status, message } = classifyGeminiError(
        err,
        model,
        clientInfo.usingUserKey
      );
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/analyze', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawDilemma = typeof body.dilemma === 'string' ? body.dilemma.trim() : '';
    const rawOptions = Array.isArray(body.options) ? body.options : [];
    const cleanOptions = rawOptions
      .filter((o): o is string => typeof o === 'string')
      .map((o, idx) => (o.trim() || `Option ${String.fromCharCode(65 + idx)}`).slice(0, 200))
      .slice(0, 6);

    while (cleanOptions.length < 2) {
      const idx = cleanOptions.length;
      cleanOptions.push(`Option ${String.fromCharCode(65 + idx)}`);
    }

    const leaning =
      body.leaning === 'TIE' ||
      (typeof body.leaning === 'number' &&
        Number.isInteger(body.leaning) &&
        body.leaning >= 0 &&
        body.leaning < cleanOptions.length)
        ? body.leaning
        : 'TIE';

    const model =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : DEFAULT_MODEL;

    const dilemma =
      (rawDilemma || 'Should I take the bold new path or stick with the proven option?').slice(
        0,
        2000
      );

    const userKey = extractUserApiKey(req);
    const clientInfo = createGeminiClient(userKey);
    if (!clientInfo) {
      res.status(503).json({
        error:
          'Server demo key is not configured. Add your own Gemini API key in Engine Settings or switch to Offline Heuristic.',
      });
      return;
    }

    const ip = getClientIp(req);
    let reservation: QuotaReservation | null = null;
    if (!clientInfo.usingUserKey) {
      const reserved = tryReserveDailyQuotas(demoAnalyzeUsage, ip, DEMO_DAILY_LIMIT);
      if (!reserved.ok) {
        res.status(429).json({
          error:
            reserved.reason === 'global'
              ? `Global daily free demo limit reached (${GLOBAL_DAILY_LIMIT}/day). Add your own Gemini API key in Engine Settings for unlimited analyses, or switch to Offline Heuristic.`
              : `Daily free demo limit reached (${DEMO_DAILY_LIMIT}/${DEMO_DAILY_LIMIT} analyses used today). Add your own Gemini API key in Engine Settings for unlimited analyses, or switch to Offline Heuristic.`,
          code: 'DEMO_QUOTA_EXCEEDED',
          quota: getDemoQuotaStatus(ip),
        });
        return;
      }
      reservation = reserved.reservation;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        controller.abort();
      }
    });

    const prompt = JSON.stringify(
      {
        dilemma,
        options: cleanOptions.map((label, idx) => ({
          slot: `Option ${String.fromCharCode(65 + idx)}`,
          label,
        })),
        initialLeaning:
          leaning === 'TIE'
            ? 'Tied / Undecided'
            : `Option ${String.fromCharCode(65 + leaning)} (${cleanOptions[leaning]})`,
      },
      null,
      2
    );

    try {
      const response = await withRetryAndTimeout(
        () =>
          clientInfo.ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseSchema: ANALYSIS_RESPONSE_SCHEMA,
            },
          }),
        45000,
        2,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        reservation?.refund();
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown> | null;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        !Array.isArray(parsed.criteria) ||
        !Array.isArray(parsed.options)
      ) {
        reservation?.refund();
        res.status(502).json({ error: 'Gemini returned an invalid analysis payload.' });
        return;
      }

      const fallbackCriteria = [
        { id: 'crit_0', label: 'Long-Term Upside', weight: 8 },
        { id: 'crit_1', label: 'Financial Impact', weight: 7 },
        { id: 'crit_2', label: 'Peace of Mind', weight: 7 },
        { id: 'crit_3', label: 'Time & Energy', weight: 6 },
        { id: 'crit_4', label: 'Reversibility', weight: 6 },
      ];

      const rawCriteria = Array.isArray(parsed.criteria) ? parsed.criteria : [];
      const recommendedCriteria = fallbackCriteria.map((fb, idx) => {
        const entry = (rawCriteria[idx] && typeof rawCriteria[idx] === 'object'
          ? rawCriteria[idx]
          : {}) as Record<string, unknown>;
        return {
          id: `crit_${idx}`,
          label:
            typeof entry.label === 'string' && entry.label.trim()
              ? entry.label.trim().slice(0, 48)
              : fb.label,
          weight: clampInt(entry.weight, 1, 10, fb.weight),
        };
      });

      const rawParsedOptions = Array.isArray(parsed.options) ? parsed.options : [];
      const normalizedOptions = cleanOptions.map((label, optIdx) => {
        const entry = (rawParsedOptions[optIdx] && typeof rawParsedOptions[optIdx] === 'object'
          ? rawParsedOptions[optIdx]
          : {}) as Record<string, unknown>;
        const rawScores = Array.isArray(entry.scores) ? entry.scores : [];
        const scores: Record<string, number> = {};
        recommendedCriteria.forEach((c, cIdx) => {
          scores[c.id] = clampInt(rawScores[cIdx], 1, 10, 6);
        });

        const swotRaw = (entry.swot && typeof entry.swot === 'object'
          ? entry.swot
          : {}) as Record<string, unknown>;

        return {
          label,
          scores,
          pros: normalizeProConItems(entry.pros, [`Clear upside with "${label}"`]),
          cons: normalizeProConItems(entry.cons, [`Trade-offs or effort in "${label}"`]),
          swot: {
            S: normalizeStringArray(swotRaw.S, [`Core strength of "${label}"`]),
            W: normalizeStringArray(swotRaw.W, [`Execution risk in "${label}"`]),
            O: normalizeStringArray(swotRaw.O, [`Expands future optionality`]),
            T: normalizeStringArray(swotRaw.T, [`External timing or resource friction`]),
          },
          devilsAdvocate:
            typeof entry.devilsAdvocate === 'string' && entry.devilsAdvocate.trim()
              ? entry.devilsAdvocate.trim()
              : `Question the hidden assumptions behind "${label}".`,
        };
      });

      const revRaw = (parsed.reversibility ?? {}) as Record<string, unknown>;
      const lensesRaw = (parsed.lenses ?? {}) as Record<string, unknown>;
      const hybridRaw = (parsed.hybridOption ?? {}) as Record<string, unknown>;

      const biasesRaw = Array.isArray(parsed.biases) ? parsed.biases : [];
      const biases = biasesRaw
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
        .map((b) => ({
          name:
            typeof b.name === 'string' && b.name.trim()
              ? b.name.trim().toUpperCase()
              : 'COGNITIVE BIAS',
          tip:
            typeof b.tip === 'string' && b.tip.trim()
              ? b.tip.trim()
              : 'Double-check assumptions before committing.',
        }))
        .slice(0, 4);

      const defaultHorizons = ['10 DAYS', '10 MONTHS', '10 YEARS'];
      const tmRaw = Array.isArray(parsed.timeMachine) ? parsed.timeMachine : [];
      const timeMachine = defaultHorizons.map((horizon, hIdx) => {
        const entry = (tmRaw[hIdx] && typeof tmRaw[hIdx] === 'object'
          ? tmRaw[hIdx]
          : {}) as Record<string, unknown>;
        const rawResults = Array.isArray(entry.optionResults) ? entry.optionResults : [];

        return {
          horizon:
            typeof entry.horizon === 'string' && entry.horizon.trim()
              ? entry.horizon.trim().toUpperCase()
              : horizon,
          optionResults: cleanOptions.map((label, oIdx) => {
            const resObj = (rawResults[oIdx] && typeof rawResults[oIdx] === 'object'
              ? rawResults[oIdx]
              : {}) as Record<string, unknown>;
            return {
              score: clampInt(resObj.score, 0, 100, 60),
              note:
                typeof resObj.note === 'string' && resObj.note.trim()
                  ? resObj.note.trim()
                  : `${label} outlook for ${horizon.toLowerCase()}.`,
            };
          }),
        };
      });

      res.json({
        usedUserKey: clientInfo.usingUserKey,
        quota: getDemoQuotaStatus(ip),
        analysis: {
          dilemma,
          leaning,
          source: 'LIVE_GEMINI',
          modelUsed: model,
          recommendedCriteria,
          options: normalizedOptions,
          reversibility: {
            type:
              typeof revRaw.type === 'string' && revRaw.type.trim()
                ? revRaw.type.trim().toUpperCase()
                : '2-WAY DOOR (REVERSIBLE)',
            pct: clampInt(revRaw.pct, 0, 100, 70),
            desc:
              typeof revRaw.desc === 'string' && revRaw.desc.trim()
                ? revRaw.desc.trim()
                : 'Evaluate switching costs and set a 6-month checkpoint.',
          },
          biases:
            biases.length > 0
              ? biases
              : [
                  {
                    name: 'STATUS QUO BIAS',
                    tip: 'Make sure familiarity is not masquerading as safety.',
                  },
                ],
          hybridOption: {
            title:
              typeof hybridRaw.title === 'string' && hybridRaw.title.trim()
                ? hybridRaw.title.trim().toUpperCase()
                : 'THE PHASED EXPERIMENT',
            desc:
              typeof hybridRaw.desc === 'string' && hybridRaw.desc.trim()
                ? hybridRaw.desc.trim()
                : `Run a 30-day low-risk test combining the strongest elements of "${cleanOptions[0]}" and "${cleanOptions[1]}".`,
          },
          timeMachine,
          lenses: {
            pragmatist:
              typeof lensesRaw.pragmatist === 'string' && lensesRaw.pragmatist.trim()
                ? lensesRaw.pragmatist.trim()
                : `Check your 6-month runway across all ${cleanOptions.length} options.`,
            risktaker:
              typeof lensesRaw.risktaker === 'string' && lensesRaw.risktaker.trim()
                ? lensesRaw.risktaker.trim()
                : `Favor asymmetric upside if the downside is reversible.`,
            minimalist:
              typeof lensesRaw.minimalist === 'string' && lensesRaw.minimalist.trim()
                ? lensesRaw.minimalist.trim()
                : 'Choose the path that minimizes ongoing obligations and mental clutter.',
          },
          premortem: normalizeStringArray(parsed.premortem, [
            'Underestimated hidden time or energy costs in the first 90 days.',
            'Skipped setting a clear 6-month checkpoint.',
            'Optimized for short-term comfort over long-term fit.',
          ]),
          verdictSummary:
            typeof parsed.verdictSummary === 'string' && parsed.verdictSummary.trim()
              ? parsed.verdictSummary.trim()
              : undefined,
          nextStepHint:
            typeof parsed.nextStepHint === 'string' && parsed.nextStepHint.trim()
              ? parsed.nextStepHint.trim()
              : undefined,
        },
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      reservation?.refund();
      const { status, message } = classifyGeminiError(
        err,
        model,
        clientInfo.usingUserKey
      );
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dilemma Slayer server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
