import { useState } from 'react';
import { DilemmaAnalysis } from '../types/dilemma';
import { getOptionLetter } from '../utils/scoring';

interface TiebreakerTabProps {
  analysis: DilemmaAnalysis;
  isGeminiMode: boolean;
  isAnalyzing: boolean;
  landedIndex: number | null;
  regretVerdict: string | null;
  lowestOptionIndex: number;
  onLanded: (index: number) => void;
  onRegretResolved: (verdict: string) => void;
  onAdoptHybridOption: (
    action: 'add' | 'replaceLowest',
    reanalyzeWithGemini: boolean
  ) => void;
}

const MAX_OPTIONS = 6;

export function TiebreakerTab({
  analysis,
  isGeminiMode,
  isAnalyzing,
  landedIndex,
  regretVerdict,
  lowestOptionIndex,
  onLanded,
  onRegretResolved,
  onAdoptHybridOption,
}: TiebreakerTabProps) {
  const [isSpinning, setIsSpinning] = useState(false);

  const handleSpinGutCheck = () => {
    if (isSpinning || analysis.options.length === 0) return;
    setIsSpinning(true);

    window.setTimeout(() => {
      setIsSpinning(false);
      const picked = Math.floor(Math.random() * analysis.options.length);
      onLanded(picked);
    }, 1100);
  };

  const handleResolveRegret = (feeling: 'relieved' | 'disappointed') => {
    if (landedIndex === null) return;
    const chosen = analysis.options[landedIndex]?.label ?? '';
    const letter = getOptionLetter(landedIndex);
    const others = analysis.options
      .filter((_, idx) => idx !== landedIndex)
      .map((opt, i) => {
        const realIdx = i >= landedIndex ? i + 1 : i;
        return `${getOptionLetter(realIdx)} ("${opt.label}")`;
      })
      .join(' or ');

    if (feeling === 'relieved') {
      onRegretResolved(
        `GUT VERDICT: Relief confirms Option ${letter} ("${chosen}") is what you truly want.`
      );
    } else {
      onRegretResolved(
        `GUT VERDICT: Disappointment rules out Option ${letter} ("${chosen}") — your gut prefers ${others}.`
      );
    }
  };

  const chosenOption =
    landedIndex !== null ? analysis.options[landedIndex] ?? null : null;
  const landedLetter =
    landedIndex !== null ? getOptionLetter(landedIndex) : '?';

  const canAddNewOption = analysis.options.length < MAX_OPTIONS;
  const nextLetter = getOptionLetter(analysis.options.length);
  const lowestLetter = getOptionLetter(lowestOptionIndex);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Coin-Flip / Wheel Regret Test */}
      <div className="border-2 border-black p-5 bg-white flex flex-col items-center text-center justify-between">
        <div>
          <span className="bg-black text-white font-pixel text-[10px] px-2 py-1 inline-block mb-2">
            GUT-CHECK
          </span>
          <h3 className="font-pixel text-xs sm:text-sm mb-2">
            {analysis.options.length === 2
              ? 'COIN-FLIP REGRET TEST'
              : 'WHEEL-OF-FATE REGRET TEST'}
          </h3>
          <p className="text-xs font-bold text-black/75 mb-5">
            Draw a random option across all {analysis.options.length} choices and
            notice your instant emotional reaction.
          </p>
        </div>

        <div
          className={`w-20 h-20 border-4 border-black bg-[#4c1d95] text-white flex items-center justify-center font-pixel text-lg mb-5 shadow-[3px_3px_0px_#000] ${
            isSpinning ? 'coin-flipping' : ''
          }`}
        >
          {isSpinning ? '8B' : landedLetter}
        </div>

        <button
          type="button"
          disabled={isSpinning}
          onClick={handleSpinGutCheck}
          className="brutal-btn bg-[#4c1d95] text-white px-5 py-2.5 font-pixel text-[10px] mb-3"
        >
          {isSpinning
            ? 'ROLLING...'
            : analysis.options.length === 2
            ? 'FLIP PIXEL COIN'
            : `SPIN ACROSS ${analysis.options.length} OPTIONS`}
        </button>

        {chosenOption && !isSpinning && (
          <div className="w-full border-2 border-black bg-black text-white p-4 space-y-3 mt-2">
            <div className="font-pixel text-[10px]">
              LANDED ON OPTION {landedLetter}:{' '}
              {chosenOption.label.toUpperCase()}
            </div>
            <p className="text-xs font-bold">
              Are you relieved, or secretly disappointed?
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => handleResolveRegret('relieved')}
                className="brutal-btn bg-white text-black px-3 py-1.5 font-pixel text-[10px]"
              >
                RELIEVED
              </button>
              <button
                type="button"
                onClick={() => handleResolveRegret('disappointed')}
                className="brutal-btn bg-[#4c1d95] text-white border-white px-3 py-1.5 font-pixel text-[10px]"
              >
                DISAPPOINTED
              </button>
            </div>
          </div>
        )}

        {regretVerdict && (
          <div className="mt-3 text-xs font-bold border-2 border-black p-2.5 bg-[#4c1d95] text-white w-full">
            {regretVerdict}
          </div>
        )}
      </div>

      {/* Hidden Hybrid Option Generator */}
      <div className="border-2 border-black p-5 bg-[#4c1d95] text-white flex flex-col justify-between">
        <div>
          <span className="bg-black text-white font-pixel text-[10px] px-2 py-1 inline-block mb-2">
            HYBRID PATH
          </span>
          <h3 className="font-pixel text-xs sm:text-sm mb-2">
            SYNTHESIS &ldquo;OPTION {nextLetter}&rdquo;
          </h3>
          <p className="text-xs font-bold mb-4 text-white/85">
            Break the trade-offs with a low-risk hybrid experiment:
          </p>

          <div className="bg-white text-black border-2 border-black p-4 mb-4">
            <div className="font-pixel text-xs text-[#4c1d95] mb-2">
              {analysis.hybridOption.title}
            </div>
            <p className="text-xs font-bold leading-relaxed">
              {analysis.hybridOption.desc}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {canAddNewOption && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onAdoptHybridOption('add', false)}
              className="brutal-btn bg-black text-white border-white px-4 py-3 font-pixel text-[10px] w-full"
            >
              ADD AS OPTION {nextLetter}
            </button>
          )}

          {canAddNewOption && isGeminiMode && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onAdoptHybridOption('add', true)}
              className="brutal-btn bg-white text-black px-4 py-2.5 font-pixel text-[10px] w-full"
            >
              {isAnalyzing
                ? 'RE-ANALYZING WITH GEMINI...'
                : `ADD OPTION ${nextLetter} & RE-ANALYZE WITH GEMINI`}
            </button>
          )}

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => onAdoptHybridOption('replaceLowest', isGeminiMode)}
            className="brutal-btn bg-white text-black px-4 py-2 font-pixel text-[10px] w-full"
          >
            {isAnalyzing
              ? 'RE-ANALYZING...'
              : `REPLACE LOWEST (OPTION ${lowestLetter})`}
          </button>
        </div>
      </div>
    </div>
  );
}
