import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiGuideModal } from './components/ApiGuideModal';
import { BadgesModal } from './components/BadgesModal';
import { DilemmaInput } from './components/DilemmaInput';
import { EngineSettingsModal } from './components/EngineSettingsModal';
import { HeaderHud } from './components/HeaderHud';
import { LogModal } from './components/LogModal';
import { VerdictPanel } from './components/VerdictPanel';
import { WorkspaceTabs } from './components/WorkspaceTabs';
import { BADGE_DEFS, usePlayerProgress } from './hooks/usePlayerProgress';
import {
  analyzeDilemma,
  fetchServerGeminiStatus,
  suggestOptionsForDilemma,
} from './services/geminiService';
import { DEFAULT_CRITERIA, PRESETS } from './services/heuristicEngine';
import {
  CriterionWeight,
  DemoQuotaStatus,
  DilemmaAnalysis,
  DilemmaInputData,
  EngineSettings,
  KeyStorageMode,
  OptionAnalysis,
} from './types/dilemma';
import { calculateWeightedTotals, getOptionLetter } from './utils/scoring';

const ENGINE_SETTINGS_KEY = 'dilemma_slayer_engine_settings_v2';
const AUTO_OPTIONS_MODE_KEY = 'dilemma_slayer_auto_options_mode';
const USER_KEY_SESSION_STORAGE = 'dilemma_slayer_user_gemini_key_session';
const USER_KEY_LOCAL_STORAGE = 'dilemma_slayer_user_gemini_key_local';
const LEGACY_API_SETTINGS_KEY = 'dilemma_slayer_gemini_settings';
const LEGACY_DRAFT_SESSION_KEY = 'dilemma_slayer_workspace_draft';
const DRAFT_SESSION_KEY = 'dilemma_slayer_workspace_draft_v2';

function loadInitialAutoMode(): boolean {
  try {
    return localStorage.getItem(AUTO_OPTIONS_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadInitialEngineSettings(): EngineSettings {
  try {
    localStorage.removeItem(LEGACY_API_SETTINGS_KEY);
    localStorage.removeItem('dilemma_slayer_engine_settings');
    const raw = localStorage.getItem(ENGINE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EngineSettings>;
      const validModels = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
      const keyStorage: KeyStorageMode =
        parsed.keyStorage === 'session' || parsed.keyStorage === 'local'
          ? parsed.keyStorage
          : 'memory';
      return {
        mode: parsed.mode === 'heuristic' ? 'heuristic' : 'gemini',
        model:
          typeof parsed.model === 'string' && validModels.has(parsed.model)
            ? parsed.model
            : 'gemini-3.5-flash-lite',
        keyStorage,
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return {
    mode: 'gemini',
    model: 'gemini-3.5-flash-lite',
    keyStorage: 'memory',
  };
}

function loadInitialUserApiKey(storageMode: KeyStorageMode): string {
  try {
    if (storageMode === 'session') {
      return sessionStorage.getItem(USER_KEY_SESSION_STORAGE) || '';
    }
    if (storageMode === 'local') {
      return localStorage.getItem(USER_KEY_LOCAL_STORAGE) || '';
    }
  } catch {
    // Ignore storage read issues
  }
  return '';
}

function persistUserApiKey(key: string, storageMode: KeyStorageMode) {
  const trimmed = key.trim();
  try {
    if (storageMode === 'session' && trimmed) {
      sessionStorage.setItem(USER_KEY_SESSION_STORAGE, trimmed);
    } else {
      sessionStorage.removeItem(USER_KEY_SESSION_STORAGE);
    }
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    if (storageMode === 'local' && trimmed) {
      localStorage.setItem(USER_KEY_LOCAL_STORAGE, trimmed);
    } else {
      localStorage.removeItem(USER_KEY_LOCAL_STORAGE);
    }
  } catch {
    // Ignore localStorage errors
  }
}

interface WorkspaceDraft {
  input: DilemmaInputData;
  criteria: CriterionWeight[];
  analysis: DilemmaAnalysis | null;
}

function loadInitialDraft(): WorkspaceDraft {
  try {
    sessionStorage.removeItem(LEGACY_DRAFT_SESSION_KEY);
    const raw = sessionStorage.getItem(DRAFT_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceDraft>;
      if (
        parsed.input &&
        Array.isArray(parsed.input.options) &&
        parsed.input.options.length >= 2 &&
        Array.isArray(parsed.criteria)
      ) {
        return {
          input: parsed.input,
          criteria: parsed.criteria,
          analysis: parsed.analysis ?? null,
        };
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return {
    input: { dilemma: '', options: ['', ''], leaning: 'TIE' },
    criteria: DEFAULT_CRITERIA.map((c) => ({ ...c })),
    analysis: null,
  };
}

export default function App() {
  const {
    player,
    levelInfo,
    toast,
    showToast,
    awardXP,
    unlockBadge,
    addDecisionLog,
    setLogHindsight,
    deleteDecisionLog,
  } = usePlayerProgress();

  const initialDraft = useMemo(() => loadInitialDraft(), []);

  const [input, setInput] = useState<DilemmaInputData>(initialDraft.input);
  const [criteria, setCriteria] = useState<CriterionWeight[]>(
    initialDraft.criteria
  );
  const [showAllSliders, setShowAllSliders] = useState(false);

  const [analysis, setAnalysis] = useState<DilemmaAnalysis | null>(
    initialDraft.analysis
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingOptions, setIsGeneratingOptions] = useState(false);
  const [autoMode, setAutoMode] = useState<boolean>(loadInitialAutoMode);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiErrorQuotaExceeded, setApiErrorQuotaExceeded] = useState(false);
  const [analysisEditedLocally, setAnalysisEditedLocally] = useState(false);

  const [engineSettings, setEngineSettings] = useState<EngineSettings>(
    loadInitialEngineSettings
  );
  const [userApiKey, setUserApiKey] = useState<string>(() =>
    loadInitialUserApiKey(loadInitialEngineSettings().keyStorage)
  );
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [demoQuota, setDemoQuota] = useState<DemoQuotaStatus>(() => ({
    limit: 3,
    remaining: 3,
    resetAt: Date.now() + 86400000,
  }));

  const [badgesOpen, setBadgesOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const optionsAbortRef = useRef<AbortController | null>(null);
  const optionsAutoManagedRef = useRef<boolean>(
    initialDraft.input.options.every((o) => !o.trim())
  );
  const lastAutoSuggestedDilemmaRef = useRef<string>('');
  const rewardedSignaturesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    void fetchServerGeminiStatus().then((status) => {
      setServerConfigured(status.configured);
      setDemoQuota(status.quota);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ENGINE_SETTINGS_KEY, JSON.stringify(engineSettings));
    } catch {
      // Ignore storage write issues
    }
  }, [engineSettings]);

  useEffect(() => {
    try {
      const draft: WorkspaceDraft = { input, criteria, analysis };
      sessionStorage.setItem(DRAFT_SESSION_KEY, JSON.stringify(draft));
    } catch {
      // Ignore sessionStorage quota issues
    }
  }, [input, criteria, analysis]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_OPTIONS_MODE_KEY, String(autoMode));
    } catch {
      // Ignore storage write issues
    }
  }, [autoMode]);

  const weightsModified = useMemo(() => {
    if (analysisEditedLocally) return true;
    const baseline = analysis?.recommendedCriteria ?? DEFAULT_CRITERIA;
    if (criteria.length !== baseline.length) return true;
    return criteria.some(
      (c, idx) =>
        c.id !== baseline[idx]?.id || c.weight !== baseline[idx]?.weight
    );
  }, [criteria, analysis, analysisEditedLocally]);

  const runSuggestOptions = useCallback(
    async (
      targetInput: DilemmaInputData,
      opts?: { replaceAuto?: boolean; silentError?: boolean }
    ): Promise<string[] | null> => {
      const trimmedDilemma = targetInput.dilemma.trim();
      if (trimmedDilemma.length < 5) {
        return null;
      }

      optionsAbortRef.current?.abort();
      const controller = new AbortController();
      optionsAbortRef.current = controller;

      const allEmpty = targetInput.options.every((o) => !o.trim());
      const replaceAuto =
        opts?.replaceAuto ?? (allEmpty || optionsAutoManagedRef.current);

      setIsGeneratingOptions(true);
      const {
        options: suggested,
        quota,
        quotaExceeded,
        error,
        cancelled,
      } = await suggestOptionsForDilemma({
        dilemma: trimmedDilemma,
        existingOptions: targetInput.options,
        replaceAuto,
        mode: engineSettings.mode,
        model: engineSettings.model,
        userApiKey,
        signal: controller.signal,
      });

      if (quota) {
        setDemoQuota(quota);
      }

      if (optionsAbortRef.current === controller) {
        optionsAbortRef.current = null;
      }
      setIsGeneratingOptions(false);

      if (cancelled) {
        return null;
      }

      if (error || !suggested) {
        if (!opts?.silentError) {
          setApiError(error || 'Unable to generate options from question.');
          setApiErrorQuotaExceeded(Boolean(quotaExceeded));
        }
        return null;
      }

      setApiError(null);
      setApiErrorQuotaExceeded(false);
      optionsAutoManagedRef.current = replaceAuto;
      lastAutoSuggestedDilemmaRef.current = trimmedDilemma;

      setInput((prev) => ({
        ...prev,
        options: suggested,
        leaning:
          typeof prev.leaning === 'number' && prev.leaning >= suggested.length
            ? 'TIE'
            : prev.leaning,
      }));

      return suggested;
    },
    [engineSettings.mode, engineSettings.model, userApiKey]
  );

  useEffect(() => {
    if (!autoMode || isAnalyzing) return;
    const trimmed = input.dilemma.trim();
    if (trimmed.length < 12) return;
    if (trimmed === lastAutoSuggestedDilemmaRef.current) return;

    const shouldAutoFill =
      optionsAutoManagedRef.current || input.options.some((o) => !o.trim());
    if (!shouldAutoFill) return;

    const timer = window.setTimeout(() => {
      void runSuggestOptions(input, { silentError: false });
    }, 850);

    return () => window.clearTimeout(timer);
  }, [autoMode, input, isAnalyzing, runSuggestOptions]);

  const runAnalysis = useCallback(
    async (
      overrideInput?: DilemmaInputData,
      overrideMode?: EngineSettings['mode']
    ) => {
      let targetInput = overrideInput ?? input;
      const targetMode = overrideMode ?? engineSettings.mode;

      abortControllerRef.current?.abort();
      optionsAbortRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      setApiError(null);
      setApiErrorQuotaExceeded(false);

      // If Auto Mode is on and any option fields are empty, populate/expand options first
      if (
        autoMode &&
        targetInput.dilemma.trim().length >= 5 &&
        targetInput.options.some((o) => !o.trim())
      ) {
        const allEmpty = targetInput.options.every((o) => !o.trim());
        const replaceAuto = allEmpty || optionsAutoManagedRef.current;
        setIsGeneratingOptions(true);
        const autoRes = await suggestOptionsForDilemma({
          dilemma: targetInput.dilemma.trim(),
          existingOptions: targetInput.options,
          replaceAuto,
          mode: targetMode,
          model: engineSettings.model,
          userApiKey,
          signal: controller.signal,
        });
        setIsGeneratingOptions(false);

        if (autoRes.quota) {
          setDemoQuota(autoRes.quota);
        }

        if (autoRes.cancelled) {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          setIsAnalyzing(false);
          showToast('CANCELLED', 'Analysis request cancelled.');
          return;
        }

        if (autoRes.error) {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          setIsAnalyzing(false);
          setApiError(autoRes.error);
          setApiErrorQuotaExceeded(Boolean(autoRes.quotaExceeded));
          return;
        }

        if (autoRes.options && autoRes.options.length >= 2) {
          optionsAutoManagedRef.current = replaceAuto;
          lastAutoSuggestedDilemmaRef.current = targetInput.dilemma.trim();
          targetInput = {
            ...targetInput,
            options: autoRes.options,
            leaning:
              typeof targetInput.leaning === 'number' &&
              targetInput.leaning >= autoRes.options.length
                ? 'TIE'
                : targetInput.leaning,
          };
          setInput(targetInput);
        }
      }

      const {
        analysis: result,
        quota,
        quotaExceeded,
        error,
        cancelled,
      } = await analyzeDilemma({
        input: targetInput,
        mode: targetMode,
        model: engineSettings.model,
        userApiKey,
        signal: controller.signal,
      });

      if (quota) {
        setDemoQuota(quota);
      }

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      setIsAnalyzing(false);

      if (cancelled) {
        showToast('CANCELLED', 'Analysis request cancelled.');
        return;
      }

      if (error || !result) {
        setApiError(error || 'Unable to complete Gemini analysis.');
        setApiErrorQuotaExceeded(Boolean(quotaExceeded));
        return;
      }

      // Preserve any user-added custom criteria while dynamically updating question-tailored criteria & weights
      const customCriteria = criteria.filter((c) => c.isCustom);
      const nextCriteria: CriterionWeight[] = [
        ...result.recommendedCriteria.map((c) => ({ ...c })),
        ...customCriteria.map((c) => ({ ...c })),
      ];

      const hydratedResult: DilemmaAnalysis =
        customCriteria.length > 0
          ? {
              ...result,
              options: result.options.map((opt) => {
                const nextScores = { ...opt.scores };
                customCriteria.forEach((cc) => {
                  if (typeof nextScores[cc.id] !== 'number') {
                    nextScores[cc.id] = 5;
                  }
                });
                return { ...opt, scores: nextScores };
              }),
            }
          : result;

      setCriteria(nextCriteria);
      setAnalysis(hydratedResult);
      setAnalysisEditedLocally(false);

      const optionSig = hydratedResult.options
        .map((o) => o.label.trim().toLowerCase())
        .join('|');
      const signature = `${hydratedResult.dilemma.trim().toLowerCase()}|${optionSig}|${hydratedResult.source}`;
      if (!rewardedSignaturesRef.current.has(signature)) {
        rewardedSignaturesRef.current.add(signature);
        awardXP(25, null);
      }
      unlockBadge('first_analysis');
    },
    [
      input,
      criteria,
      autoMode,
      engineSettings,
      userApiKey,
      awardXP,
      unlockBadge,
      showToast,
    ]
  );

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    optionsAbortRef.current?.abort();
  };

  const handleInputChange = (
    next: DilemmaInputData,
    editedOptionIndex?: number
  ) => {
    if (editedOptionIndex !== undefined) {
      if (next.options.every((o) => !o.trim())) {
        optionsAutoManagedRef.current = true;
        lastAutoSuggestedDilemmaRef.current = '';
      } else {
        optionsAutoManagedRef.current = false;
      }
    }
    setInput(next);
  };

  const handleToggleAutoMode = () => {
    const nextAuto = !autoMode;
    setAutoMode(nextAuto);
    setApiError(null);
    setApiErrorQuotaExceeded(false);

    if (!nextAuto) {
      optionsAbortRef.current?.abort();
      setIsGeneratingOptions(false);
      showToast('AUTO MODE OFF', 'Manage option fields manually.');
      return;
    }

    showToast(
      'AUTO MODE ON',
      'Option boxes will auto-fill & expand from your question.'
    );
    if (input.dilemma.trim().length >= 8 && !isAnalyzing) {
      const allEmpty = input.options.every((o) => !o.trim());
      const replaceAuto = allEmpty || optionsAutoManagedRef.current;
      void runSuggestOptions(input, { replaceAuto });
    }
  };

  const handleAutoFillOptions = async () => {
    if (input.dilemma.trim().length < 5) {
      showToast('ADD A QUESTION', 'Enter your decision question first.');
      return;
    }
    const allEmpty = input.options.every((o) => !o.trim());
    const replaceAuto = allEmpty || optionsAutoManagedRef.current;
    const prevCount = input.options.length;
    const suggested = await runSuggestOptions(input, { replaceAuto });
    if (suggested) {
      showToast(
        'OPTIONS UPDATED',
        suggested.length > prevCount
          ? `Expanded to ${suggested.length} options from your question.`
          : `Populated ${suggested.length} options from your question.`
      );
    }
  };

  const handleLoadPreset = (key: 'job' | 'city' | 'buy') => {
    optionsAbortRef.current?.abort();
    setIsGeneratingOptions(false);
    const preset: DilemmaInputData = {
      ...PRESETS[key],
      options: [...PRESETS[key].options],
    };
    optionsAutoManagedRef.current = false;
    lastAutoSuggestedDilemmaRef.current = preset.dilemma.trim();
    setInput(preset);
    void runAnalysis(preset);
  };

  const canReset = useMemo(() => {
    const hasDilemmaText = input.dilemma.trim().length > 0;
    const hasOptionText = input.options.some((o) => o.trim().length > 0);
    const hasExtraOptions = input.options.length !== 2;
    const hasCustomLeaning = input.leaning !== 'TIE';
    return Boolean(
      analysis ||
        hasDilemmaText ||
        hasOptionText ||
        hasExtraOptions ||
        hasCustomLeaning ||
        weightsModified ||
        apiError
    );
  }, [analysis, input, weightsModified, apiError]);

  const handleResetAll = () => {
    abortControllerRef.current?.abort();
    optionsAbortRef.current?.abort();
    setIsAnalyzing(false);
    setIsGeneratingOptions(false);
    setApiError(null);
    setApiErrorQuotaExceeded(false);
    setAnalysis(null);
    setAnalysisEditedLocally(false);
    setShowAllSliders(false);
    setCriteria(DEFAULT_CRITERIA.map((c) => ({ ...c })));
    setInput({ dilemma: '', options: ['', ''], leaning: 'TIE' });
    optionsAutoManagedRef.current = true;
    lastAutoSuggestedDilemmaRef.current = '';
    try {
      sessionStorage.removeItem(DRAFT_SESSION_KEY);
      sessionStorage.removeItem(LEGACY_DRAFT_SESSION_KEY);
    } catch {
      // Ignore storage removal issues
    }
    showToast(
      'FRESH SLATE',
      'Cleared question, options, weights, and analysis.'
    );
  };

  const handleUpdateWeight = (id: CriterionWeight['id'], value: number) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, weight: value } : c))
    );
  };

  const handleAddCriterion = (label: string) => {
    const id = `custom_${Date.now()}`;
    setCriteria((prev) => [...prev, { id, label, weight: 6, isCustom: true }]);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt) => ({
          ...opt,
          scores: { ...opt.scores, [id]: 5 },
        })),
      };
    });
  };

  const handleRemoveCriterion = (id: CriterionWeight['id']) => {
    setCriteria((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetWeights = () => {
    const baseline = analysis?.recommendedCriteria ?? DEFAULT_CRITERIA;
    setCriteria(baseline.map((c) => ({ ...c })));
    setAnalysisEditedLocally(false);
  };

  const handleAddProCon = (
    optIndex: number,
    kind: 'pros' | 'cons',
    text: string
  ) => {
    setAnalysisEditedLocally(true);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt, idx) =>
          idx === optIndex
            ? { ...opt, [kind]: [...opt[kind], { text, weight: 2 }] }
            : opt
        ),
      };
    });
  };

  const handleCycleProConWeight = (
    optIndex: number,
    kind: 'pros' | 'cons',
    itemIndex: number
  ) => {
    setAnalysisEditedLocally(true);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt, idx) =>
          idx === optIndex
            ? {
                ...opt,
                [kind]: opt[kind].map((item, i) =>
                  i === itemIndex
                    ? {
                        ...item,
                        weight:
                          item.weight === 1 ? 2 : item.weight === 2 ? 3 : 1,
                      }
                    : item
                ),
              }
            : opt
        ),
      };
    });
  };

  const handleRemoveProCon = (
    optIndex: number,
    kind: 'pros' | 'cons',
    itemIndex: number
  ) => {
    setAnalysisEditedLocally(true);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt, idx) =>
          idx === optIndex
            ? {
                ...opt,
                [kind]: opt[kind].filter((_, i) => i !== itemIndex),
              }
            : opt
        ),
      };
    });
  };

  const handleUpdateCriterionScore = (
    optIndex: number,
    criterionId: string,
    nextScore: number
  ) => {
    setAnalysisEditedLocally(true);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt, idx) =>
          idx === optIndex
            ? { ...opt, scores: { ...opt.scores, [criterionId]: nextScore } }
            : opt
        ),
      };
    });
  };

  const handleAdoptHybridOption = (
    action: 'add' | 'replaceLowest',
    reanalyzeWithGemini: boolean
  ) => {
    if (!analysis) return;
    const hybridTitle = analysis.hybridOption.title;
    const canAdd = action === 'add' && input.options.length < 6;
    const { ranked } = calculateWeightedTotals(analysis, criteria);
    const lowestIdx =
      ranked[ranked.length - 1]?.index ??
      Math.max(0, analysis.options.length - 1);

    const nextOptions = canAdd
      ? [...input.options, hybridTitle]
      : input.options.map((o, idx) => (idx === lowestIdx ? hybridTitle : o));

    const nextInput: DilemmaInputData = {
      ...input,
      options: nextOptions,
    };
    setInput(nextInput);

    if (reanalyzeWithGemini && engineSettings.mode === 'gemini') {
      awardXP(20, `Re-analyzing with ${hybridTitle}...`);
      unlockBadge('option_c');
      void runAnalysis(nextInput);
      return;
    }

    const hybridScores: Record<string, number> = {};
    criteria.forEach((c, idx) => {
      hybridScores[c.id] = idx % 2 === 0 ? 8 : 7;
    });

    const hybridOptionAnalysis: OptionAnalysis = {
      label: hybridTitle,
      scores: hybridScores,
      pros: [
        { text: 'Combines upside with downside protection', weight: 3 },
        { text: 'Preserves reversibility & optionality', weight: 2 },
        { text: 'Tests key assumptions without going all-in', weight: 2 },
      ],
      cons: [
        { text: 'Requires coordination or phased execution', weight: 2 },
        { text: 'Slightly less clean-cut than a single bet', weight: 1 },
      ],
      swot: {
        S: ['Balanced risk/reward profile', 'High optionality'],
        W: ['Takes extra planning to structure'],
        O: ['Can escalate or exit cleanly after pilot'],
        T: ['Staying stuck in half-measures too long'],
      },
      devilsAdvocate: `A half-step can become a stall tactic. Give "${hybridTitle}" a strict deadline so you still commit if it works.`,
    };

    const targetLetter = canAdd
      ? getOptionLetter(analysis.options.length)
      : getOptionLetter(lowestIdx);

    setAnalysisEditedLocally(true);
    setAnalysis((prev) => {
      if (!prev) return prev;
      const updatedOptions = canAdd
        ? [...prev.options, hybridOptionAnalysis]
        : prev.options.map((o, idx) =>
            idx === lowestIdx ? hybridOptionAnalysis : o
          );

      const updatedTimeMachine = prev.timeMachine.map((tm, tmIdx) => {
        const score = tmIdx === 0 ? 78 : tmIdx === 1 ? 82 : 80;
        const note = 'Balanced test preserves upside while limiting regret.';
        const nextResults = canAdd
          ? [...tm.optionResults, { score, note }]
          : tm.optionResults.map((res, idx) =>
              idx === lowestIdx ? { score, note } : res
            );
        return { ...tm, optionResults: nextResults };
      });

      return {
        ...prev,
        options: updatedOptions,
        timeMachine: updatedTimeMachine,
      };
    });

    awardXP(20, `Hybrid added as Option ${targetLetter}`);
    unlockBadge('option_c');
  };

  const handleLockInDecision = (optIndex: number) => {
    if (!analysis) return;
    const chosenName = analysis.options[optIndex]?.label;
    if (!chosenName) return;
    addDecisionLog(analysis.dilemma, chosenName);
    awardXP(50, `Saved: ${chosenName}`);
    unlockBadge('decider');
  };

  const handleSetHindsight = (
    id: number,
    status: 'Good Call' | 'Lesson Learned',
    note?: string
  ) => {
    setLogHindsight(id, status, note);
    awardXP(30, null);
    unlockBadge('hindsight');
  };

  const isGeminiMode = engineSettings.mode === 'gemini';
  const hasUserKey = Boolean(userApiKey.trim());

  const leaderIndex = useMemo(() => {
    if (!analysis) return 0;
    return calculateWeightedTotals(analysis, criteria).leader.index;
  }, [analysis, criteria]);

  return (
    <>
      <HeaderHud
        levelInfo={levelInfo}
        xp={player.xp}
        badgeCount={player.badges.length}
        totalBadges={BADGE_DEFS.length}
        logCount={player.logs.length}
        isGeminiMode={isGeminiMode}
        activeModel={engineSettings.model}
        hasUserKey={hasUserKey}
        demoQuota={demoQuota}
        onOpenBadges={() => setBadgesOpen(true)}
        onOpenLog={() => setLogOpen(true)}
        onOpenApiGuide={() => setGuideOpen(true)}
        onOpenEngineSettings={() => setSettingsOpen(true)}
      />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 brutal-box-black px-4 py-3 max-w-xs"
        >
          <div className="font-pixel text-[10px] text-white mb-1">
            {toast.title}
          </div>
          <div className="text-xs text-white/90">{toast.msg}</div>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 mt-8 space-y-10">
        {/* 1. Dilemma Input */}
        <DilemmaInput
          input={input}
          isAnalyzing={isAnalyzing}
          isGeneratingOptions={isGeneratingOptions}
          autoMode={autoMode}
          hasAnalyzed={Boolean(analysis)}
          canReset={canReset}
          isGeminiMode={isGeminiMode}
          activeModel={engineSettings.model}
          hasUserKey={hasUserKey}
          demoQuota={demoQuota}
          onChange={handleInputChange}
          onToggleAutoMode={handleToggleAutoMode}
          onAutoFillOptions={() => void handleAutoFillOptions()}
          onLoadPreset={handleLoadPreset}
          onResetAll={handleResetAll}
          onOpenEngineSettings={() => setSettingsOpen(true)}
          onAnalyze={() => void runAnalysis()}
          onCancelAnalysis={handleCancelAnalysis}
        />

        {/* Server Gemini Error / Demo Quota Banner */}
        {apiError && (
          <div className="brutal-box-black p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-white">{apiError}</p>
            <div className="flex flex-wrap gap-2">
              {apiErrorQuotaExceeded && (
                <>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="brutal-btn bg-[#5b21b6] text-white border-white px-3 py-1 font-pixel text-[9px]"
                  >
                    ADD OWN API KEY
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="brutal-btn bg-white text-black px-3 py-1 font-pixel text-[9px]"
                  >
                    API GUIDE
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setEngineSettings((prev) => ({ ...prev, mode: 'heuristic' }));
                  setApiError(null);
                  setApiErrorQuotaExceeded(false);
                  void runAnalysis(undefined, 'heuristic');
                }}
                className="brutal-btn bg-[#4c1d95] text-white border-white px-3 py-1 font-pixel text-[9px]"
              >
                RUN OFFLINE HEURISTIC
              </button>
              <button
                type="button"
                onClick={() => {
                  setApiError(null);
                  setApiErrorQuotaExceeded(false);
                }}
                className="brutal-btn bg-white text-black px-2.5 py-1 font-pixel text-[9px]"
              >
                DISMISS
              </button>
            </div>
          </div>
        )}

        {/* Main Analysis Workspace */}
        {analysis && (
          <div className="space-y-10">
            {/* 2. Live Verdict & Priority Weights */}
            <VerdictPanel
              analysis={analysis}
              criteria={criteria}
              weightsModified={weightsModified}
              showAllSliders={showAllSliders}
              onToggleSliders={() => setShowAllSliders((prev) => !prev)}
              onUpdateWeight={handleUpdateWeight}
              onAddCriterion={handleAddCriterion}
              onRemoveCriterion={handleRemoveCriterion}
              onResetWeights={handleResetWeights}
            />

            {/* 3. Consolidated 4-Tab Deep-Dive Workspace */}
            <WorkspaceTabs
              analysis={analysis}
              criteria={criteria}
              isGeminiMode={isGeminiMode}
              isAnalyzing={isAnalyzing}
              onAddProCon={handleAddProCon}
              onCycleProConWeight={handleCycleProConWeight}
              onRemoveProCon={handleRemoveProCon}
              onUpdateCriterionScore={handleUpdateCriterionScore}
              onVisitBlindSpots={() => unlockBadge('devil_challenger')}
              onCoinFlipResolved={() => {
                awardXP(15, null);
                unlockBadge('gut_truster');
              }}
              onAdoptHybridOption={handleAdoptHybridOption}
            />

            {/* 4. Lock In Decision Footer */}
            <section
              id="section-commit"
              className="brutal-box-black p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <h3 className="font-pixel text-xs text-white mb-1">
                  READY TO LOCK IN YOUR DECISION?
                </h3>
                <p className="text-xs text-white/75">
                  Save to your Hindsight Log to track outcomes later.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {analysis.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    title={opt.label}
                    onClick={() => handleLockInDecision(idx)}
                    className={`brutal-btn px-4 py-2.5 font-pixel text-[10px] ${
                      idx === leaderIndex
                        ? 'bg-[#4c1d95] text-white border-white'
                        : 'bg-white text-black'
                    }`}
                  >
                    CHOOSE {getOptionLetter(idx)}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="max-w-5xl mx-auto px-4 mt-10">
        <div className="border-t-2 border-white/25 pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-white/80">
          <span className="font-pixel text-[9px] text-white">
            DILEMMA SLAYER
          </span>
          <span>
            CREATED BY <span className="text-white underline decoration-white/60">JAFPHET GRENGIA</span>
          </span>
        </div>
      </footer>

      {/* Modals */}
      <BadgesModal
        isOpen={badgesOpen}
        unlockedIds={player.badges}
        onClose={() => setBadgesOpen(false)}
      />

      <LogModal
        isOpen={logOpen}
        logs={player.logs}
        onSetHindsight={handleSetHindsight}
        onDeleteLog={deleteDecisionLog}
        onClose={() => setLogOpen(false)}
      />

      <EngineSettingsModal
        key={settingsOpen ? 'open' : 'closed'}
        isOpen={settingsOpen}
        settings={engineSettings}
        userApiKey={userApiKey}
        serverConfigured={serverConfigured}
        demoQuota={demoQuota}
        onSave={(nextSettings, nextUserKey) => {
          const cleanKey = nextUserKey.trim();
          setEngineSettings(nextSettings);
          setUserApiKey(cleanKey);
          persistUserApiKey(cleanKey, nextSettings.keyStorage);
          setApiError(null);
          setApiErrorQuotaExceeded(false);
          showToast(
            'ENGINE UPDATED',
            nextSettings.mode === 'heuristic'
              ? 'Switched to Offline Heuristic mode.'
              : cleanKey
              ? `Unlimited Gemini (${nextSettings.model}) with your own key.`
              : `Free Demo Gemini (${nextSettings.model}) · ${demoQuota.remaining}/${demoQuota.limit} left today.`
          );
        }}
        onOpenGuide={() => setGuideOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <ApiGuideModal
        isOpen={guideOpen}
        demoQuota={demoQuota}
        hasUserKey={hasUserKey}
        onOpenSettings={() => setSettingsOpen(true)}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}
