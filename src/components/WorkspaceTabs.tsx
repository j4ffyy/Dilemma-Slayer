import { useEffect, useState } from 'react';
import {
  CriterionWeight,
  DilemmaAnalysis,
  OptionAnalysis,
} from '../types/dilemma';
import { calculateWeightedTotals, getOptionLetter } from '../utils/scoring';
import { BlindSpotLab, BlindSpotView, LensType } from './BlindSpotLab';
import { TiebreakerTab } from './TiebreakerTab';

type TabId = 'pros-table' | 'future-swot' | 'blindspots' | 'tiebreaker';

interface WorkspaceTabsProps {
  analysis: DilemmaAnalysis;
  criteria: CriterionWeight[];
  isGeminiMode: boolean;
  isAnalyzing: boolean;
  onAddProCon: (
    optIndex: number,
    kind: 'pros' | 'cons',
    text: string
  ) => void;
  onCycleProConWeight: (
    optIndex: number,
    kind: 'pros' | 'cons',
    itemIndex: number
  ) => void;
  onRemoveProCon: (
    optIndex: number,
    kind: 'pros' | 'cons',
    itemIndex: number
  ) => void;
  onUpdateCriterionScore: (
    optIndex: number,
    criterionId: string,
    nextScore: number
  ) => void;
  onVisitBlindSpots: () => void;
  onCoinFlipResolved: () => void;
  onAdoptHybridOption: (
    action: 'add' | 'replaceLowest',
    reanalyzeWithGemini: boolean
  ) => void;
}

export function WorkspaceTabs({
  analysis,
  criteria,
  isGeminiMode,
  isAnalyzing,
  onAddProCon,
  onCycleProConWeight,
  onRemoveProCon,
  onUpdateCriterionScore,
  onVisitBlindSpots,
  onCoinFlipResolved,
  onAdoptHybridOption,
}: WorkspaceTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('pros-table');
  const [swotOptIndex, setSwotOptIndex] = useState<number>(0);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  // Lifted tab sub-states so switching tabs preserves state
  const [blindSpotView, setBlindSpotView] = useState<BlindSpotView>('biases');
  const [blindSpotLens, setBlindSpotLens] = useState<LensType>('pragmatist');
  const [devilTarget, setDevilTarget] = useState<number>(
    typeof analysis.leaning === 'number' &&
      analysis.leaning < analysis.options.length
      ? analysis.leaning
      : 0
  );
  const [landedIndex, setLandedIndex] = useState<number | null>(null);
  const [regretVerdict, setRegretVerdict] = useState<string | null>(null);

  const optionsSignature = analysis.options.map((o) => o.label).join('|');

  useEffect(() => {
    setDevilTarget(
      typeof analysis.leaning === 'number' &&
        analysis.leaning < analysis.options.length
        ? analysis.leaning
        : 0
    );
    setSwotOptIndex((prev) =>
      prev < analysis.options.length ? prev : 0
    );
    setLandedIndex(null);
    setRegretVerdict(null);
  }, [analysis.dilemma, optionsSignature, analysis.leaning, analysis.options.length]);

  const handleSwitchTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab === 'blindspots') {
      onVisitBlindSpots();
    }
  };

  const handleDraftSubmit = (
    optIndex: number,
    kind: 'pros' | 'cons',
    draftKey: string
  ) => {
    const val = (draftInputs[draftKey] || '').trim();
    if (!val) return;
    onAddProCon(optIndex, kind, val);
    setDraftInputs((prev) => ({ ...prev, [draftKey]: '' }));
  };

  const renderProConCard = (optIndex: number, opt: OptionAnalysis) => {
    const letter = getOptionLetter(optIndex);
    const proKey = `pro_${optIndex}`;
    const conKey = `con_${optIndex}`;

    return (
      <div
        key={`${optIndex}-${opt.label}`}
        className="border-2 border-black p-4 bg-white space-y-4"
      >
        <div className="bg-black text-white px-3 py-2 font-pixel text-[11px] truncate">
          {letter}. {opt.label.toUpperCase()}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-pixel text-[10px] text-[#4c1d95]">
              + PROS ({opt.pros.length})
            </span>
            <span className="text-[10px] font-bold text-black/55">
              Click x1–x3 to weight
            </span>
          </div>
          <ul className="space-y-1.5 text-xs font-bold">
            {opt.pros.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 border border-black/30 p-2 bg-white"
              >
                <span>+ {item.text}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCycleProConWeight(optIndex, 'pros', idx)}
                    title="Cycle importance weight (1-3)"
                    className={`font-pixel text-[9px] px-1.5 py-0.5 border border-black cursor-pointer ${
                      item.weight === 3
                        ? 'bg-[#4c1d95] text-white'
                        : item.weight === 2
                        ? 'bg-black text-white'
                        : 'bg-white text-black'
                    }`}
                  >
                    x{item.weight}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveProCon(optIndex, 'pros', idx)}
                    aria-label={`Remove pro ${item.text}`}
                    className="text-[10px] font-pixel px-1.5 text-black/60 hover:text-black cursor-pointer"
                  >
                    x
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 mt-2">
            <input
              type="text"
              value={draftInputs[proKey] ?? ''}
              onChange={(e) =>
                setDraftInputs((prev) => ({
                  ...prev,
                  [proKey]: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleDraftSubmit(optIndex, 'pros', proKey);
                }
              }}
              placeholder="Add pro..."
              className="w-full border border-black px-2.5 py-1 text-xs font-bold"
            />
            <button
              type="button"
              onClick={() => handleDraftSubmit(optIndex, 'pros', proKey)}
              className="brutal-btn bg-[#4c1d95] text-white px-3 py-1 font-pixel text-[10px]"
            >
              +
            </button>
          </div>
        </div>

        <div>
          <div className="font-pixel text-[10px] text-black mb-2">
            - CONS ({opt.cons.length})
          </div>
          <ul className="space-y-1.5 text-xs font-bold">
            {opt.cons.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 border border-black p-2 bg-[#4c1d95]/10 text-black"
              >
                <span>- {item.text}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCycleProConWeight(optIndex, 'cons', idx)}
                    title="Cycle importance weight (1-3)"
                    className={`font-pixel text-[9px] px-1.5 py-0.5 border border-black cursor-pointer ${
                      item.weight === 3
                        ? 'bg-[#4c1d95] text-white'
                        : item.weight === 2
                        ? 'bg-black text-white'
                        : 'bg-white text-black'
                    }`}
                  >
                    x{item.weight}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveProCon(optIndex, 'cons', idx)}
                    aria-label={`Remove con ${item.text}`}
                    className="text-[10px] font-pixel px-1.5 text-black/60 hover:text-black cursor-pointer"
                  >
                    x
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 mt-2">
            <input
              type="text"
              value={draftInputs[conKey] ?? ''}
              onChange={(e) =>
                setDraftInputs((prev) => ({
                  ...prev,
                  [conKey]: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleDraftSubmit(optIndex, 'cons', conKey);
                }
              }}
              placeholder="Add con..."
              className="w-full border border-black px-2.5 py-1 text-xs font-bold"
            />
            <button
              type="button"
              onClick={() => handleDraftSubmit(optIndex, 'cons', conKey)}
              className="brutal-btn bg-black text-white px-3 py-1 font-pixel text-[10px]"
            >
              +
            </button>
          </div>
        </div>
      </div>
    );
  };

  const safeSwotIdx =
    swotOptIndex >= 0 && swotOptIndex < analysis.options.length
      ? swotOptIndex
      : 0;
  const swotData = analysis.options[safeSwotIdx]?.swot ?? {
    S: [],
    W: [],
    O: [],
    T: [],
  };
  const swotBoxes: Array<{
    k: keyof typeof swotData;
    title: string;
    bg: string;
  }> = [
    { k: 'S', title: 'STRENGTHS', bg: 'bg-white text-black' },
    { k: 'W', title: 'WEAKNESSES', bg: 'bg-[#4c1d95] text-white' },
    { k: 'O', title: 'OPPORTUNITIES', bg: 'bg-[#4c1d95] text-white' },
    { k: 'T', title: 'THREATS', bg: 'bg-black text-white' },
  ];

  const { ranked } = calculateWeightedTotals(analysis, criteria);
  const lowestOptionIndex =
    ranked[ranked.length - 1]?.index ??
    Math.max(0, analysis.options.length - 1);

  return (
    <section id="section-tabs">
      {/* 4 Clean Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleSwitchTab('pros-table')}
          className={`brutal-btn px-4 py-2.5 font-pixel text-[10px] ${
            activeTab === 'pros-table'
              ? 'bg-[#4c1d95] text-white'
              : 'bg-white text-black'
          }`}
        >
          1. PROS &amp; MATRIX
        </button>
        <button
          type="button"
          onClick={() => handleSwitchTab('future-swot')}
          className={`brutal-btn px-4 py-2.5 font-pixel text-[10px] ${
            activeTab === 'future-swot'
              ? 'bg-[#4c1d95] text-white'
              : 'bg-white text-black'
          }`}
        >
          2. FUTURE &amp; SWOT
        </button>
        <button
          type="button"
          onClick={() => handleSwitchTab('blindspots')}
          className={`brutal-btn px-4 py-2.5 font-pixel text-[10px] ${
            activeTab === 'blindspots'
              ? 'bg-[#4c1d95] text-white'
              : 'bg-white text-black'
          }`}
        >
          3. BLIND-SPOT LAB
        </button>
        <button
          type="button"
          onClick={() => handleSwitchTab('tiebreaker')}
          className={`brutal-btn px-4 py-2.5 font-pixel text-[10px] ${
            activeTab === 'tiebreaker'
              ? 'bg-[#4c1d95] text-white'
              : 'bg-white text-black'
          }`}
        >
          4. GUT-CHECK &amp; HYBRID
        </button>
      </div>

      {/* Tab Panels Container */}
      <div className="brutal-box p-6 mt-2">
        {/* TAB 1: PROS & CONS + WEIGHTED MATRIX */}
        {activeTab === 'pros-table' && (
          <div className="space-y-8">
            <div>
              <div className="border-b-2 border-black pb-2 mb-4">
                <h3 className="font-pixel text-xs sm:text-sm">
                  PROS &amp; CONS BALANCE ({analysis.options.length} OPTIONS)
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {analysis.options.map((opt, idx) =>
                  renderProConCard(idx, opt)
                )}
              </div>
            </div>

            <div>
              <div className="border-b-2 border-black pb-2 mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-pixel text-xs sm:text-sm">
                  WEIGHTED CRITERIA MATRIX
                </h3>
                <span className="text-xs font-bold text-black/70">
                  Adjust Priority Weights or fine-tune 1–10 scores live
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-2 border-black text-left border-collapse">
                  <thead>
                    <tr className="bg-black text-white font-pixel text-[10px]">
                      <th className="p-3 border border-black">CRITERION</th>
                      <th className="p-3 border border-black">WEIGHT</th>
                      {analysis.options.map((opt, idx) => (
                        <th key={idx} className="p-3 border border-black">
                          {getOptionLetter(idx)}: {opt.label.toUpperCase()}
                        </th>
                      ))}
                      <th className="p-3 border border-black">EDGE</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-bold tabular-nums">
                    {criteria.map((c) => {
                      const rowStats = analysis.options.map((opt) => {
                        const raw = opt.scores[c.id] ?? 5;
                        return { raw, weighted: raw * c.weight };
                      });
                      const maxWeighted = Math.max(
                        ...rowStats.map((r) => r.weighted)
                      );
                      const leaders = rowStats
                        .map((r, idx) => (r.weighted === maxWeighted ? idx : -1))
                        .filter((idx) => idx !== -1);

                      const edge =
                        leaders.length !== 1
                          ? 'TIE'
                          : `OPT ${getOptionLetter(leaders[0])}`;

                      return (
                        <tr key={c.id} className="border-b border-black">
                          <td className="p-3 border border-black">{c.label}</td>
                          <td className="p-3 border border-black font-pixel text-[10px]">
                            x{c.weight}
                          </td>
                          {analysis.options.map((opt, optIdx) => {
                            const { raw, weighted } = rowStats[optIdx];
                            return (
                              <td
                                key={optIdx}
                                className="p-3 border border-black"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span>
                                    {raw}/10{' '}
                                    <span className="text-[#4c1d95]">
                                      ({weighted})
                                    </span>
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      aria-label={`Decrease ${opt.label} ${c.label} score`}
                                      onClick={() =>
                                        onUpdateCriterionScore(
                                          optIdx,
                                          c.id,
                                          Math.max(1, raw - 1)
                                        )
                                      }
                                      className="border border-black px-1.5 text-[10px] hover:bg-black hover:text-white cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Increase ${opt.label} ${c.label} score`}
                                      onClick={() =>
                                        onUpdateCriterionScore(
                                          optIdx,
                                          c.id,
                                          Math.min(10, raw + 1)
                                        )
                                      }
                                      className="border border-black px-1.5 text-[10px] hover:bg-black hover:text-white cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              </td>
                            );
                          })}
                          <td className="p-3 border border-black bg-[#4c1d95] text-white font-pixel text-[10px] whitespace-nowrap">
                            {edge}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: 10/10/10 TIME MACHINE + SWOT MATRIX */}
        {activeTab === 'future-swot' && (
          <div className="space-y-8">
            <div>
              <div className="border-b-2 border-black pb-2 mb-4">
                <h3 className="font-pixel text-xs sm:text-sm">
                  10 / 10 / 10 TIME HORIZON
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {analysis.timeMachine.map((tm) => (
                  <div
                    key={tm.horizon}
                    className="border-2 border-black p-4 bg-white space-y-3"
                  >
                    <div className="font-pixel text-[10px] bg-black text-white inline-block px-2 py-1">
                      {tm.horizon}
                    </div>
                    {analysis.options.map((opt, optIdx) => {
                      const entry = tm.optionResults[optIdx] ?? {
                        score: 65,
                        note: 'Outcome depends on follow-through.',
                      };
                      return (
                        <div
                          key={optIdx}
                          className={
                            optIdx > 0 ? 'pt-2 border-t border-black/15' : ''
                          }
                        >
                          <div className="flex justify-between gap-2 text-xs font-bold mb-1">
                            <span className="truncate">
                              {getOptionLetter(optIdx)}. {opt.label}
                            </span>
                            <span className="font-pixel text-[10px] tabular-nums shrink-0">
                              {entry.score}%
                            </span>
                          </div>
                          <div className="pixel-bar-bg mb-1">
                            <div
                              className="pixel-bar-fill"
                              style={{ width: `${entry.score}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-black/80 font-bold">
                            {entry.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-2 mb-4">
                <h3 className="font-pixel text-xs sm:text-sm">SWOT MATRIX</h3>
                <div className="flex flex-wrap gap-2">
                  {analysis.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSwotOptIndex(idx)}
                      className={`brutal-btn px-3 py-1 font-pixel text-[10px] ${
                        safeSwotIdx === idx
                          ? 'bg-[#4c1d95] text-white'
                          : 'bg-white text-black'
                      }`}
                    >
                      {getOptionLetter(idx)}: {opt.label.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {swotBoxes.map((b) => (
                  <div key={b.k} className={`border-2 border-black p-4 ${b.bg}`}>
                    <div className="font-pixel text-[11px] mb-2.5 underline">
                      {b.title}
                    </div>
                    <ul className="space-y-1.5 text-xs font-bold">
                      {swotData[b.k].map((item, idx) => (
                        <li key={idx}>&bull; {item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AI BLIND-SPOT LAB */}
        {activeTab === 'blindspots' && (
          <BlindSpotLab
            analysis={analysis}
            view={blindSpotView}
            lens={blindSpotLens}
            devilTarget={devilTarget}
            onChangeView={setBlindSpotView}
            onChangeLens={setBlindSpotLens}
            onChangeDevilTarget={setDevilTarget}
          />
        )}

        {/* TAB 4: GUT-CHECK & HYBRID OPTION */}
        {activeTab === 'tiebreaker' && (
          <TiebreakerTab
            analysis={analysis}
            isGeminiMode={isGeminiMode}
            isAnalyzing={isAnalyzing}
            landedIndex={landedIndex}
            regretVerdict={regretVerdict}
            lowestOptionIndex={lowestOptionIndex}
            onLanded={(idx) => {
              setLandedIndex(idx);
              setRegretVerdict(null);
            }}
            onRegretResolved={(verdict) => {
              setRegretVerdict(verdict);
              onCoinFlipResolved();
            }}
            onAdoptHybridOption={onAdoptHybridOption}
          />
        )}
      </div>
    </section>
  );
}
