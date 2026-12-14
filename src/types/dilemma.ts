export type CriterionId = string;

export interface CriterionWeight {
  id: CriterionId;
  label: string;
  weight: number;
  isCustom?: boolean;
}

export type CriteriaScores = Record<string, number>;

export type LeaningOption = 'TIE' | number;

export interface DilemmaInputData {
  dilemma: string;
  options: string[];
  leaning: LeaningOption;
}

export interface ProConItem {
  text: string;
  weight: 1 | 2 | 3;
}

export interface SwotData {
  S: string[];
  W: string[];
  O: string[];
  T: string[];
}

export interface OptionAnalysis {
  label: string;
  scores: CriteriaScores;
  pros: ProConItem[];
  cons: ProConItem[];
  swot: SwotData;
  devilsAdvocate: string;
}

export interface ReversibilityData {
  type: string;
  pct: number;
  desc: string;
}

export interface BiasTip {
  name: string;
  tip: string;
}

export interface HybridOptionData {
  title: string;
  desc: string;
}

export interface TimeHorizonOptionResult {
  score: number;
  note: string;
}

export interface TimeHorizonEntry {
  horizon: string;
  optionResults: TimeHorizonOptionResult[];
}

export interface PerspectiveLenses {
  pragmatist: string;
  risktaker: string;
  minimalist: string;
}

export type AnalysisEngineSource = 'LIVE_GEMINI' | 'OFFLINE_HEURISTIC';

export type EngineMode = 'gemini' | 'heuristic';

export interface DilemmaAnalysis {
  dilemma: string;
  leaning: LeaningOption;
  recommendedCriteria: CriterionWeight[];
  options: OptionAnalysis[];
  reversibility: ReversibilityData;
  biases: BiasTip[];
  hybridOption: HybridOptionData;
  timeMachine: TimeHorizonEntry[];
  lenses: PerspectiveLenses;
  premortem: string[];
  source: AnalysisEngineSource;
  modelUsed?: string;
  verdictSummary?: string;
  nextStepHint?: string;
}

export type KeyStorageMode = 'memory' | 'session' | 'local';

export interface DemoQuotaStatus {
  limit: number;
  remaining: number;
  resetAt: number;
}

export interface EngineSettings {
  mode: EngineMode;
  model: string;
  keyStorage: KeyStorageMode;
}

export interface LevelDef {
  level: number;
  title: string;
  minXp: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
}

export interface DecisionLogEntry {
  id: number;
  date: string;
  dilemma: string;
  chosen: string;
  hindsight: 'Good Call' | 'Lesson Learned' | null;
  hindsightNote?: string;
}

export interface PlayerProgress {
  xp: number;
  badges: string[];
  logs: DecisionLogEntry[];
}
