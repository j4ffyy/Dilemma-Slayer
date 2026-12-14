import {
  DemoQuotaStatus,
  DilemmaAnalysis,
  DilemmaInputData,
  EngineMode,
} from '../types/dilemma';
import {
  generateHeuristicAnalysis,
  suggestOptionsFromQuestion,
} from './heuristicEngine';

export interface GeminiModelOption {
  id: string;
  label: string;
  note: string;
}

export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'gemini-3.5-flash-lite (Default Fast)',
    note: 'Fast low-latency structured JSON model',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'gemini-4-hydrogen (Gemini 4 Flash)',
    note: 'Gemini 4 Flash model',
  },
];

function buildHeaders(userApiKey?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const trimmed = userApiKey?.trim();
  if (trimmed) {
    headers['x-gemini-api-key'] = trimmed;
  }
  return headers;
}

export async function fetchServerGeminiStatus(): Promise<{
  configured: boolean;
  defaultModel: string;
  quota: DemoQuotaStatus;
}> {
  const fallbackQuota: DemoQuotaStatus = {
    limit: 3,
    remaining: 3,
    resetAt: Date.now() + 86400000,
  };
  try {
    const response = await fetch('/api/gemini/status');
    if (!response.ok) {
      return {
        configured: false,
        defaultModel: 'gemini-3.5-flash-lite',
        quota: fallbackQuota,
      };
    }
    const data = (await response.json()) as {
      configured?: boolean;
      defaultModel?: string;
      demoLimit?: number;
      demoRemaining?: number;
      demoResetAt?: number;
    };
    return {
      configured: Boolean(data.configured),
      defaultModel: data.defaultModel || 'gemini-3.5-flash-lite',
      quota: {
        limit: typeof data.demoLimit === 'number' ? data.demoLimit : 3,
        remaining: typeof data.demoRemaining === 'number' ? data.demoRemaining : 3,
        resetAt:
          typeof data.demoResetAt === 'number'
            ? data.demoResetAt
            : fallbackQuota.resetAt,
      },
    };
  } catch {
    return {
      configured: false,
      defaultModel: 'gemini-3.5-flash-lite',
      quota: fallbackQuota,
    };
  }
}

export async function testServerGeminiConnection(
  model: string,
  userApiKey?: string
): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  try {
    const response = await fetch('/api/gemini/test', {
      method: 'POST',
      headers: buildHeaders(userApiKey),
      body: JSON.stringify({ model }),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      message?: string;
      latencyMs?: number;
    };
    return {
      ok: Boolean(data.ok),
      message: data.message || 'Unable to verify Gemini connection.',
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
    };
  } catch {
    return {
      ok: false,
      message: 'Could not reach the backend server.',
      latencyMs: 0,
    };
  }
}

export async function analyzeDilemma(params: {
  input: DilemmaInputData;
  mode: EngineMode;
  model: string;
  userApiKey?: string;
  signal?: AbortSignal;
}): Promise<{
  analysis?: DilemmaAnalysis;
  quota?: DemoQuotaStatus;
  quotaExceeded?: boolean;
  error?: string;
  cancelled?: boolean;
}> {
  const { input, mode, model, userApiKey, signal } = params;

  if (mode === 'heuristic') {
    const heuristic = generateHeuristicAnalysis(
      input.dilemma,
      input.options,
      input.leaning
    );
    return { analysis: heuristic };
  }

  try {
    const response = await fetch('/api/gemini/analyze', {
      method: 'POST',
      headers: buildHeaders(userApiKey),
      signal,
      body: JSON.stringify({
        dilemma: input.dilemma,
        options: input.options,
        leaning: input.leaning,
        model,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      analysis?: DilemmaAnalysis;
      quota?: DemoQuotaStatus;
      code?: string;
      error?: string;
    };

    if (!response.ok || !data.analysis) {
      return {
        error: data.error || `Server returned status ${response.status}.`,
        quota: data.quota,
        quotaExceeded:
          response.status === 429 && data.code === 'DEMO_QUOTA_EXCEEDED',
      };
    }

    return { analysis: data.analysis, quota: data.quota };
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return { cancelled: true };
    }
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Network error while contacting the server.',
    };
  }
}

export async function suggestOptionsForDilemma(params: {
  dilemma: string;
  existingOptions: string[];
  replaceAuto: boolean;
  mode: EngineMode;
  model: string;
  userApiKey?: string;
  signal?: AbortSignal;
}): Promise<{
  options?: string[];
  quota?: DemoQuotaStatus;
  quotaExceeded?: boolean;
  error?: string;
  cancelled?: boolean;
}> {
  const {
    dilemma,
    existingOptions,
    replaceAuto,
    mode,
    model,
    userApiKey,
    signal,
  } = params;

  if (mode === 'heuristic') {
    return {
      options: suggestOptionsFromQuestion(dilemma, existingOptions, replaceAuto),
    };
  }

  try {
    const response = await fetch('/api/gemini/suggest-options', {
      method: 'POST',
      headers: buildHeaders(userApiKey),
      signal,
      body: JSON.stringify({
        dilemma,
        existingOptions,
        replaceAuto,
        model,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      options?: string[];
      quota?: DemoQuotaStatus;
      code?: string;
      error?: string;
    };

    if (!response.ok || !Array.isArray(data.options)) {
      return {
        error: data.error || `Server returned status ${response.status}.`,
        quota: data.quota,
        quotaExceeded: response.status === 429,
      };
    }

    return { options: data.options, quota: data.quota };
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return { cancelled: true };
    }
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Network error while generating options.',
    };
  }
}
