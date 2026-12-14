import { CriterionWeight, DilemmaAnalysis } from '../types/dilemma';
import { calculateWeightedTotals } from '../utils/scoring';
import { PrioritySliders } from './PrioritySliders';

interface VerdictPanelProps {
  analysis: DilemmaAnalysis;
  criteria: CriterionWeight[];
  weightsModified: boolean;
  showAllSliders: boolean;
  onToggleSliders: () => void;
  onUpdateWeight: (id: CriterionWeight['id'], value: number) => void;
  onAddCriterion: (label: string) => void;
  onRemoveCriterion: (id: CriterionWeight['id']) => void;
  onResetWeights: () => void;
}

export function VerdictPanel({
  analysis,
  criteria,
  weightsModified,
  showAllSliders,
  onToggleSliders,
  onUpdateWeight,
  onAddCriterion,
  onRemoveCriterion,
  onResetWeights,
}: VerdictPanelProps) {
  const {
    optionTotals,
    leader,
    runnerUp,
    margin,
    confidence,
    topDriver,
    isTie,
  } = calculateWeightedTotals(analysis, criteria);

  let headline = '';
  let rationale = '';
  let nextStep = '';

  if (isTie) {
    headline = `DEADLOCK! CLOSE TIE (${leader.letter} VS ${runnerUp.letter})`;
    rationale = `${leader.label} and ${runnerUp.label} are neck-and-neck (${margin}% pair margin) under your current weights. Try the Gut-Check Test or Hybrid Option in Tab 4.`;
    nextStep =
      'Run the Regret Test in Tab 4 to surface your true preference between the top contenders.';
  } else {
    headline = `WINNER: ${leader.label.toUpperCase()}`;
    rationale =
      !weightsModified && analysis.verdictSummary
        ? analysis.verdictSummary
        : `Leads ${runnerUp.label} by ${margin}% under your current weights (${topDriver.label} is your top driver at ${topDriver.weight}/10).`;
    nextStep =
      !weightsModified && analysis.nextStepHint
        ? analysis.nextStepHint
        : `Spend 15 minutes today drafting the first concrete, reversible action for "${leader.label}".`;
  }

  return (
    <section
      id="section-verdict"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Winner & Confidence Card */}
      <div className="lg:col-span-7 brutal-box-purple p-6 flex flex-col justify-between space-y-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-black text-white font-pixel text-[10px] px-2.5 py-1">
                LIVE VERDICT
              </span>
              <span className="bg-white text-black border-2 border-black font-pixel text-[9px] px-2 py-0.5">
                {analysis.source === 'LIVE_GEMINI'
                  ? 'LIVE GEMINI'
                  : 'OFFLINE HEURISTIC'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-white text-black border-2 border-black font-pixel text-[10px] px-2 py-0.5 tabular-nums">
                MARGIN: {margin}%
              </span>
              <span className="bg-black text-white border-2 border-white font-pixel text-[10px] px-2 py-0.5 tabular-nums">
                CONFIDENCE: {confidence}%
              </span>
            </div>
          </div>
          <h2 className="font-pixel text-base sm:text-lg text-white leading-relaxed mb-2">
            {headline}
          </h2>
          <p className="text-sm text-white/90">{rationale}</p>
        </div>

        {/* Dynamic N-Option Score Bars */}
        <div className="space-y-3 bg-black p-4 border-2 border-white">
          {optionTotals.map((opt) => (
            <div key={opt.index}>
              <div className="flex justify-between gap-2 font-pixel text-[10px] mb-1.5">
                <span className="truncate">
                  {opt.letter}. {opt.label.toUpperCase()}
                </span>
                <span className="shrink-0 tabular-nums">
                  {opt.total} PTS ({opt.pct}%)
                </span>
              </div>
              <div className="w-full h-4 border-2 border-white bg-black">
                <div
                  className="pixel-bar-fill-white"
                  style={{ width: `${opt.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Clean Next Smallest Step Callout */}
        <div className="bg-white text-black border-2 border-black p-3.5 text-xs font-bold leading-relaxed">
          <span className="font-pixel text-[10px] bg-[#4c1d95] text-white px-2 py-0.5 mr-2 inline-block">
            NEXT STEP
          </span>
          <span>{nextStep}</span>
        </div>
      </div>

      {/* Right Column: Reversibility + Priority Weights */}
      <div className="lg:col-span-5 space-y-6">
        {/* Reversibility Meter */}
        <div className="brutal-box p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3">
            <span className="font-pixel text-[10px] bg-black text-white px-2 py-1 shrink-0">
              REVERSIBILITY
            </span>
            <span className="font-pixel text-[10px] text-[#4c1d95] leading-snug">
              {analysis.reversibility.type}
            </span>
          </div>
          <p className="text-xs font-bold leading-relaxed mb-3">
            {analysis.reversibility.desc}
          </p>
          <div className="pixel-bar-bg">
            <div
              className="pixel-bar-fill"
              style={{ width: `${analysis.reversibility.pct}%` }}
            />
          </div>
        </div>

        {/* Priority Weights */}
        <PrioritySliders
          criteria={criteria}
          showAll={showAllSliders}
          weightsModified={weightsModified}
          onToggleShowAll={onToggleSliders}
          onUpdateWeight={onUpdateWeight}
          onAddCriterion={onAddCriterion}
          onRemoveCriterion={onRemoveCriterion}
          onResetWeights={onResetWeights}
        />
      </div>
    </section>
  );
}
