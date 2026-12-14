import { Plus, RefreshCw, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import {
  DemoQuotaStatus,
  DilemmaInputData,
  LeaningOption,
} from '../types/dilemma';
import { getOptionLetter } from '../utils/scoring';

interface DilemmaInputProps {
  input: DilemmaInputData;
  isAnalyzing: boolean;
  isGeneratingOptions: boolean;
  autoMode: boolean;
  hasAnalyzed: boolean;
  canReset: boolean;
  isGeminiMode: boolean;
  activeModel: string;
  hasUserKey: boolean;
  demoQuota: DemoQuotaStatus;
  onChange: (next: DilemmaInputData, editedOptionIndex?: number) => void;
  onToggleAutoMode: () => void;
  onAutoFillOptions: () => void;
  onLoadPreset: (key: 'job' | 'city' | 'buy') => void;
  onResetAll: () => void;
  onOpenEngineSettings: () => void;
  onAnalyze: () => void;
  onCancelAnalysis: () => void;
}

const MAX_OPTIONS = 6;

export function DilemmaInput({
  input,
  isAnalyzing,
  isGeneratingOptions,
  autoMode,
  hasAnalyzed,
  canReset,
  isGeminiMode,
  activeModel,
  hasUserKey,
  demoQuota,
  onChange,
  onToggleAutoMode,
  onAutoFillOptions,
  onLoadPreset,
  onResetAll,
  onOpenEngineSettings,
  onAnalyze,
  onCancelAnalysis,
}: DilemmaInputProps) {
  const handleOptionChange = (index: number, value: string) => {
    const nextOptions = input.options.map((opt, idx) =>
      idx === index ? value : opt
    );
    onChange({ ...input, options: nextOptions }, index);
  };

  const handleAddOption = () => {
    if (input.options.length >= MAX_OPTIONS) return;
    onChange({
      ...input,
      options: [...input.options, ''],
    });
  };

  const handleRemoveOption = (index: number) => {
    if (input.options.length <= 2) return;
    const nextOptions = input.options.filter((_, idx) => idx !== index);
    let nextLeaning: LeaningOption = input.leaning;
    if (typeof input.leaning === 'number') {
      if (input.leaning === index) {
        nextLeaning = 'TIE';
      } else if (input.leaning > index) {
        nextLeaning = input.leaning - 1;
      }
    }
    onChange(
      {
        ...input,
        options: nextOptions,
        leaning: nextLeaning,
      },
      index
    );
  };

  const hasAllFilled = input.options.every((opt) => opt.trim().length > 0);
  const canAutoSuggest =
    input.dilemma.trim().length >= 5 &&
    !isGeneratingOptions &&
    !isAnalyzing &&
    (!hasAllFilled || input.options.length < MAX_OPTIONS);

  return (
    <section id="section-input" className="brutal-box p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 border-b-2 border-black pb-3">
        <div className="flex items-center gap-2.5">
          <span className="bg-black text-white font-pixel text-[10px] px-2 py-1">
            01
          </span>
          <h2 className="font-pixel text-xs sm:text-sm">DEFINE YOUR DILEMMA</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold mr-1 text-black/70">
            PRESETS:
          </span>
          <button
            type="button"
            onClick={() => onLoadPreset('job')}
            className="brutal-btn bg-white text-black px-2.5 py-1 text-xs font-bold"
          >
            Job vs. Startup
          </button>
          <button
            type="button"
            onClick={() => onLoadPreset('city')}
            className="brutal-btn bg-white text-black px-2.5 py-1 text-xs font-bold"
          >
            Move Cities
          </button>
          <button
            type="button"
            onClick={() => onLoadPreset('buy')}
            className="brutal-btn bg-white text-black px-2.5 py-1 text-xs font-bold"
          >
            Buy vs. Rent
          </button>
          <button
            type="button"
            onClick={onResetAll}
            disabled={!canReset}
            title="Clear question, options, weights, and results"
            className="brutal-btn bg-black text-white px-2.5 py-1 font-pixel text-[9px] flex items-center gap-1 ml-1 disabled:opacity-40"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="input-dilemma"
            className="block font-pixel text-[10px] mb-2"
          >
            WHAT DECISION ARE YOU STUCK ON?
          </label>
          <textarea
            id="input-dilemma"
            rows={2}
            value={input.dilemma}
            onChange={(e) => onChange({ ...input, dilemma: e.target.value })}
            placeholder="e.g. Should I leave my stable corporate job to join an early-stage startup, or stay and push for a promotion?"
            className="w-full border-2 border-black p-3 text-sm font-bold focus:outline-none focus:bg-[#4c1d95] focus:text-white placeholder:text-black/45 focus:placeholder:text-white/60"
          />
        </div>

        {/* Options Toolbar with Automatic Mode Toggle & Auto-Fill/Add Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="font-pixel text-[10px]">
              OPTIONS ({input.options.length}/{MAX_OPTIONS})
            </span>
            {autoMode && (
              <span className="text-[11px] font-bold text-[#4c1d95]">
                {isGeneratingOptions
                  ? 'Detecting options from question...'
                  : 'Auto-populates boxes as you type'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoMode}
              aria-pressed={autoMode}
              className={`brutal-btn px-3 py-1.5 font-pixel text-[9px] flex items-center gap-1.5 ${
                autoMode
                  ? 'bg-[#4c1d95] text-white'
                  : 'bg-white text-black'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>AUTO MODE: {autoMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onAutoFillOptions}
              disabled={!canAutoSuggest}
              className="brutal-btn bg-white text-black px-3 py-1.5 font-pixel text-[9px] flex items-center gap-1.5 disabled:opacity-45"
            >
              {isGeneratingOptions ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>FILLING...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3 h-3" />
                  <span>
                    {hasAllFilled
                      ? '+ AUTO-ADD FROM QUESTION'
                      : 'AUTO-FILL FROM QUESTION'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {input.options.map((optionValue, idx) => {
            const letter = getOptionLetter(idx);
            const inputId = `input-opt-${idx}`;
            const placeholder =
              idx === 0
                ? 'e.g. Join the Startup'
                : idx === 1
                ? 'e.g. Stay at Corporate Job'
                : `e.g. Option ${letter} path`;

            return (
              <div key={idx}>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={inputId}
                    className="block font-pixel text-[10px]"
                  >
                    OPTION {letter}
                  </label>
                  {input.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      aria-label={`Remove Option ${letter}`}
                      className="text-[10px] font-pixel px-1.5 py-0.5 border border-black bg-white text-black hover:bg-black hover:text-white cursor-pointer"
                    >
                      REMOVE
                    </button>
                  )}
                </div>
                <input
                  id={inputId}
                  type="text"
                  value={optionValue}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={placeholder}
                  className="w-full border-2 border-black p-2.5 text-sm font-bold focus:outline-none focus:bg-[#4c1d95] focus:text-white"
                />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAddOption}
              disabled={input.options.length >= MAX_OPTIONS}
              className="brutal-btn bg-white text-black px-3 py-2 font-pixel text-[10px] flex items-center gap-1.5 disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {input.options.length >= MAX_OPTIONS
                  ? `MAX ${MAX_OPTIONS} OPTIONS`
                  : `ADD OPTION ${getOptionLetter(input.options.length)}`}
              </span>
            </button>
            <span className="text-[11px] font-bold text-black/65">
              Add manually or use Auto Mode
            </span>
          </div>

          <div className="w-full sm:w-64">
            <label
              htmlFor="input-leaning"
              className="block font-pixel text-[10px] mb-1.5"
            >
              CURRENT LEANING
            </label>
            <select
              id="input-leaning"
              value={input.leaning === 'TIE' ? 'TIE' : String(input.leaning)}
              onChange={(e) => {
                const raw = e.target.value;
                onChange({
                  ...input,
                  leaning: raw === 'TIE' ? 'TIE' : parseInt(raw, 10),
                });
              }}
              className="w-full border-2 border-black p-2.5 text-sm font-bold bg-white focus:outline-none"
            >
              <option value="TIE">No favorite / Tied</option>
              {input.options.map((opt, idx) => {
                const letter = getOptionLetter(idx);
                const label = opt.trim();
                return (
                  <option key={idx} value={String(idx)}>
                    Option {letter}
                    {label ? `: ${label}` : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t-2 border-black/15 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-black/75">
          <span
            className={`font-pixel text-[9px] px-2 py-1 border-2 border-black ${
              isGeminiMode ? 'bg-[#4c1d95] text-white' : 'bg-white text-black'
            }`}
          >
            {isGeminiMode ? `LIVE GEMINI (${activeModel})` : 'OFFLINE HEURISTIC'}
          </span>
          {isGeminiMode && (
            <button
              type="button"
              onClick={onOpenEngineSettings}
              className="font-pixel text-[9px] px-2 py-1 border-2 border-black bg-white text-black hover:bg-black hover:text-white cursor-pointer"
            >
              {hasUserKey
                ? 'OWN KEY · UNLIMITED'
                : `DEMO: ${demoQuota.remaining}/${demoQuota.limit} LEFT TODAY`}
            </button>
          )}
          <span>
            Criteria &amp; priority weights auto-adapt to your question.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAnalyzing && (
            <button
              type="button"
              onClick={onCancelAnalysis}
              className="brutal-btn bg-white text-black px-3.5 py-3 font-pixel text-[10px] flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>CANCEL</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className="brutal-btn bg-[#4c1d95] text-white px-6 py-3 font-pixel text-xs flex items-center gap-2 whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>ANALYZING...</span>
              </>
            ) : hasAnalyzed && isGeminiMode ? (
              <span>RE-ANALYZE WITH GEMINI &rarr;</span>
            ) : (
              <span>BREAK THE TIE &rarr;</span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
