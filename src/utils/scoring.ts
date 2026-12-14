import {
  CriterionWeight,
  DilemmaAnalysis,
  ProConItem,
} from '../types/dilemma';

export interface OptionScoreSummary {
  index: number;
  letter: string;
  label: string;
  total: number;
  pct: number;
}

export interface WeightedTotalsResult {
  optionTotals: OptionScoreSummary[];
  ranked: OptionScoreSummary[];
  leader: OptionScoreSummary;
  runnerUp: OptionScoreSummary;
  margin: number;
  confidence: number;
  topDriver: CriterionWeight;
  isTie: boolean;
}

export function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

function sumProConWeight(items: ProConItem[]): number {
  return items.reduce((acc, item) => acc + item.weight * 2, 0);
}

export function calculateWeightedTotals(
  analysis: DilemmaAnalysis,
  criteria: CriterionWeight[]
): WeightedTotalsResult {
  const rawTotals = analysis.options.map((opt, index) => {
    let scoreSum = 0;
    criteria.forEach((c) => {
      scoreSum += (opt.scores[c.id] ?? 5) * c.weight;
    });
    const netProCon = sumProConWeight(opt.pros) - sumProConWeight(opt.cons);
    return {
      index,
      letter: getOptionLetter(index),
      label: opt.label,
      total: Math.max(1, scoreSum + netProCon),
    };
  });

  const grandTotal = rawTotals.reduce((acc, item) => acc + item.total, 0) || 1;

  const optionTotals: OptionScoreSummary[] = rawTotals.map((item) => ({
    ...item,
    pct: Math.round((item.total / grandTotal) * 100),
  }));

  const ranked = [...optionTotals].sort((a, b) => b.total - a.total);
  const leader = ranked[0];
  const runnerUp = ranked[1] ?? ranked[0];

  // Relative margin between #1 and #2 normalized over their combined pair so 2+ options scale cleanly
  const topPairSum = leader.total + runnerUp.total || 1;
  const pairMargin = Math.round(
    (Math.abs(leader.total - runnerUp.total) / topPairSum) * 100
  );

  const isTie = ranked.length > 1 && pairMargin <= 4;
  const confidence = Math.min(96, 55 + pairMargin * 2);

  const topDriver =
    [...criteria].sort((x, y) => y.weight - x.weight)[0] ??
    criteria[0] ?? {
      id: 'default',
      label: 'Primary Priority',
      weight: 5,
    };

  return {
    optionTotals,
    ranked,
    leader,
    runnerUp,
    margin: pairMargin,
    confidence,
    topDriver,
    isTie,
  };
}
