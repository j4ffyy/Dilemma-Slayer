import {
  CriterionWeight,
  DilemmaAnalysis,
  DilemmaInputData,
  LeaningOption,
  OptionAnalysis,
  ProConItem,
} from '../types/dilemma';

export const DEFAULT_CRITERIA: CriterionWeight[] = [
  { id: 'crit_0', label: 'Growth & Learning', weight: 8 },
  { id: 'crit_1', label: 'Money / ROI', weight: 7 },
  { id: 'crit_2', label: 'Peace of Mind', weight: 7 },
  { id: 'crit_3', label: 'Free Time & Energy', weight: 6 },
  { id: 'crit_4', label: 'Prestige / Impact', weight: 5 },
];

export const PRESETS: Record<'job' | 'city' | 'buy', DilemmaInputData> = {
  job: {
    dilemma:
      'Should I leave my stable corporate job to join an early-stage startup, or stay for a guaranteed promotion?',
    options: ['Join Early-Stage Startup', 'Stay at Corporate Job'],
    leaning: 'TIE',
  },
  city: {
    dilemma:
      "I've lived in my hometown for years, but I have a chance to move to a big expensive city for new opportunities. Should I move or stay?",
    options: ['Move to the Big City', 'Stay in Hometown'],
    leaning: '0' as unknown as LeaningOption,
  },
  buy: {
    dilemma:
      'Should I drain most of my savings to buy a home right now, or keep renting and investing the difference?',
    options: ['Buy a Home Now', 'Keep Renting & Investing'],
    leaning: 1,
  },
};

// Fix preset leaning type cleanly
PRESETS.city.leaning = 0;

function toWeightedItems(items: string[]): ProConItem[] {
  return items.map((text, idx) => ({
    text,
    weight: idx === 0 ? 3 : 2,
  }));
}

export function inferCriteriaForQuestion(text: string): CriterionWeight[] {
  const lower = text.toLowerCase();
  const isCareer = /job|startup|career|work|promot|quit|business|company|freelance/.test(lower);
  const isMoney = /buy|rent|money|invest|save|cost|house|car|salary|debt|budget/.test(lower);
  const isMove = /move|city|relocate|country|travel|home|stay|apartment/.test(lower);
  const isTime = /time|burnout|stress|health|sleep|family|balance|study|school/.test(lower);

  if (isCareer) {
    return [
      { id: 'crit_0', label: 'Skill Growth & Velocity', weight: 9 },
      { id: 'crit_1', label: 'Financial Runway & ROI', weight: 8 },
      { id: 'crit_2', label: 'Career Upside & Impact', weight: 8 },
      { id: 'crit_3', label: 'Stress & Stability', weight: 6 },
      { id: 'crit_4', label: 'Weekly Time Freedom', weight: 5 },
    ];
  }

  if (isMoney) {
    return [
      { id: 'crit_0', label: 'Long-Term Net Worth ROI', weight: 9 },
      { id: 'crit_1', label: 'Cash Liquidity & Safety', weight: 8 },
      { id: 'crit_2', label: 'Monthly Cash Flow', weight: 8 },
      { id: 'crit_3', label: 'Peace of Mind', weight: 7 },
      { id: 'crit_4', label: 'Flexibility & Exit Ease', weight: 6 },
    ];
  }

  if (isMove) {
    return [
      { id: 'crit_0', label: 'Opportunity & Network', weight: 9 },
      { id: 'crit_1', label: 'Cost of Living Fit', weight: 8 },
      { id: 'crit_2', label: 'Support Network & Roots', weight: 7 },
      { id: 'crit_3', label: 'Daily Energy & Lifestyle', weight: 7 },
      { id: 'crit_4', label: 'Personal Growth', weight: 8 },
    ];
  }

  if (isTime) {
    return [
      { id: 'crit_0', label: 'Energy & Mental Health', weight: 9 },
      { id: 'crit_1', label: 'Weekly Free Time', weight: 8 },
      { id: 'crit_2', label: 'Long-Term Payoff', weight: 7 },
      { id: 'crit_3', label: 'Financial Cost', weight: 6 },
      { id: 'crit_4', label: 'Regret Minimization', weight: 7 },
    ];
  }

  return [
    { id: 'crit_0', label: 'Long-Term Upside', weight: 8 },
    { id: 'crit_1', label: 'Cost & Resource Risk', weight: 7 },
    { id: 'crit_2', label: 'Peace of Mind', weight: 7 },
    { id: 'crit_3', label: 'Time & Effort Required', weight: 6 },
    { id: 'crit_4', label: 'Reversibility & Fit', weight: 6 },
  ];
}

function cleanOptionPhrase(raw: string): string {
  let cleaned = raw
    .trim()
    .replace(/^[?\s"'`\-•*0-9.)]+/, '')
    .replace(
      /^(?:should i|could i|would i|do i|can i|shall i|am i better off|is it better to|whether to|try to|decide whether to|decide between|choose between|pick between|choosing between|between|either|or should i|should we|we could)\s+/i,
      ''
    )
    .replace(/^(?:to|just)\s+/i, '')
    .replace(/[?!.;:,"'`]+$/, '')
    .trim();

  if (!cleaned) return '';
  cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return cleaned.slice(0, 80);
}

function extractChoicesFromText(dilemma: string): string[] {
  const normalized = dilemma.trim().replace(/\s+/g, ' ');
  if (!normalized) return [];

  // Strip common opening framing before splitting choices
  const stripped = normalized
    .replace(
      /^(?:i(?:'m| am) stuck (?:on|between)|help me decide(?: between)?|should i|do i|would it be better to|what should i do:|which (?:one|option|path) should i (?:pick|choose):?)\s*/i,
      ''
    )
    .trim();

  // Split by vs / versus first, or comma + or lists
  let parts: string[] = [];
  if (/\b(?:vs\.?|versus)\b/i.test(stripped)) {
    parts = stripped.split(/\s*\b(?:vs\.?|versus)\b\s*/i);
  } else if (/,?\s+\bor\b\s+|,\s+/i.test(stripped)) {
    parts = stripped
      .replace(/,?\s+\bor\b\s+/gi, ' | ')
      .replace(/,\s+(?=[a-z0-9])/gi, ' | ')
      .split(' | ');
  }

  const cleaned = parts
    .map(cleanOptionPhrase)
    .filter((item) => item.length >= 2 && item.split(/\s+/).length <= 10);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of cleaned) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique.slice(0, 5);
}

function getComplementarySuggestions(dilemma: string): string[] {
  const lower = dilemma.toLowerCase();
  if (/job|startup|career|work|promot|quit|business|company|freelance/.test(lower)) {
    return [
      'Take a bold new role / startup',
      'Stay and negotiate current role',
      'Test freelance or advisory side sprint',
      'Delay switch 6 months & build runway',
    ];
  }
  if (/buy|rent|money|invest|save|cost|house|car|salary|debt|budget/.test(lower)) {
    return [
      'Commit capital & buy now',
      'Keep renting & invest the difference',
      'Wait 6–12 months for better terms',
      'Start with a smaller / lower-cost tier',
    ];
  }
  if (/move|city|relocate|country|travel|home|stay|apartment/.test(lower)) {
    return [
      'Move to the new location',
      'Stay rooted where you are',
      'Do a 60–90 day sublet trial',
      'Split time / seasonal hybrid stay',
    ];
  }
  if (/pet|dog|cat|adopt|foster/.test(lower)) {
    return [
      'Adopt an independent adult pet',
      'Foster first on a short trial',
      'Wait until schedule frees up',
    ];
  }
  return [
    'Pursue the high-upside change',
    'Protect current baseline & stay steady',
    'Run a time-boxed 30-day trial',
    'Defer decision until a clear milestone',
  ];
}

export function suggestOptionsFromQuestion(
  dilemmaRaw: string,
  existingOptions: string[],
  replaceAuto: boolean
): string[] {
  const dilemma = dilemmaRaw.trim();
  const nonEmptyExisting = existingOptions
    .map((o) => o.trim())
    .filter(Boolean)
    .slice(0, 6);

  const isFresh = replaceAuto || nonEmptyExisting.length === 0;
  const extracted = extractChoicesFromText(dilemma);
  const complementary = getComplementarySuggestions(dilemma);

  const seen = new Set<string>();
  const result: string[] = [];

  if (!isFresh) {
    for (const existing of nonEmptyExisting) {
      const key = existing.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(existing);
      }
    }
  } else {
    for (const item of extracted) {
      if (result.length >= 5) break;
      const key = item.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
  }

  // Ensure at least 2 options in fresh mode, or add 1 complementary box when expanding existing options
  const targetCount = isFresh
    ? Math.max(2, Math.min(4, result.length > 0 ? result.length : 3))
    : Math.min(6, result.length + 1);

  const fallbackPool = isFresh ? complementary : [...extracted, ...complementary];
  for (const candidate of fallbackPool) {
    if (result.length >= targetCount) break;
    const key = candidate.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(candidate);
    }
  }

  while (result.length < 2) {
    result.push(`Option ${String.fromCharCode(65 + result.length)}`);
  }

  return result.slice(0, 6);
}

function buildOptionProfile(
  label: string,
  index: number,
  totalOptions: number,
  criteria: CriterionWeight[],
  dilemmaText: string
): OptionAnalysis {
  const lower = `${dilemmaText} ${label}`.toLowerCase();
  const isBold = /startup|move|buy|quit|launch|new|change|switch|build|risk/.test(lower) || index === 0;
  const isSteady = /stay|keep|rent|wait|safe|status|current|corporate|save/.test(lower) || index === 1;
  const isHybrid = /hybrid|part|both|pilot|trial|test|middle|freelance|remote/.test(lower) || index >= 2;

  const baseScores: number[] = isHybrid
    ? [8, 7, 8, 7, 8]
    : isBold && !isSteady
    ? [9, 6, 8, 5, 6]
    : [5, 8, 6, 8, 7];

  // Slight deterministic variance for 3rd+ custom options so ties aren't identical
  const scores: Record<string, number> = {};
  criteria.forEach((c, cIdx) => {
    const raw = baseScores[cIdx] ?? 6;
    const offset = index >= 2 ? ((index + cIdx) % 3) - 1 : 0;
    scores[c.id] = Math.max(2, Math.min(10, raw + offset));
  });

  const pros = isHybrid && index >= 2
    ? [
        `Blends upside of "${label}" while limiting downside`,
        'Maintains optionality before full commitment',
        'Creates real-world signal quickly',
      ]
    : index === 0
    ? [
        `Higher long-term momentum and upside with "${label}"`,
        'Forces faster learning and decisive action',
        'Prevents regret from staying passive',
      ]
    : [
        `Preserves stability and predictability with "${label}"`,
        'Lower short-term friction and transition cost',
        'Keeps existing buffer and optionality intact',
      ];

  const cons = isHybrid && index >= 2
    ? [
        `Requires extra coordination to execute "${label}"`,
        totalOptions > 2 ? 'Splits focus compared to an all-in bet' : 'Takes more planning upfront',
      ]
    : index === 0
    ? [
        `Higher short-term volatility or upfront effort in "${label}"`,
        'Steeper adjustment curve in the first 90 days',
        'Leaves familiar safety buffer behind',
      ]
    : [
        `Potential growth ceiling or stagnation risk in "${label}"`,
        'May trigger "what if" curiosity later',
        'Slower compounding over a 2–3 year horizon',
      ];

  const swot = {
    S: [
      `Clear core advantage of "${label}"`,
      index === 0 ? 'High agency and upside potential' : 'Low cognitive load and proven baseline',
    ],
    W: [
      index === 0 ? 'Higher upfront effort and execution risk' : 'More incremental ceiling',
      'Requires explicit guardrails to stay on track',
    ],
    O: [
      `Unlocks follow-on moves unique to "${label}"`,
      'Builds clarity through concrete milestones',
    ],
    T: [
      index === 0 ? 'Overextension or early burnout' : 'Drifting into complacency',
      'External timing or cost surprises',
    ],
  };

  const devilsAdvocate =
    index === 0
      ? `Against "${label}": You may be romanticizing the upside while underestimating the daily grind. Once the novelty fades in 90 days, will you still want the problems that come with "${label}"?`
      : `Against "${label}": Choosing "${label}" may feel sensible today, but be honest—are you choosing it because it truly wins, or just to avoid short-term discomfort?`;

  return {
    label,
    scores,
    pros: toWeightedItems(pros),
    cons: toWeightedItems(cons),
    swot,
    devilsAdvocate,
  };
}

export function generateHeuristicAnalysis(
  dilemmaRaw: string,
  optionsRaw: string[],
  leaning: LeaningOption
): DilemmaAnalysis {
  const dilemma =
    dilemmaRaw.trim() ||
    'Should I take the bold new path or stick with the proven option?';

  const cleanOptions = optionsRaw
    .map((opt, idx) => opt.trim() || `Option ${String.fromCharCode(65 + idx)}`)
    .slice(0, 6);

  while (cleanOptions.length < 2) {
    const idx = cleanOptions.length;
    cleanOptions.push(`Option ${String.fromCharCode(65 + idx)}`);
  }

  const text = `${dilemma} ${cleanOptions.join(' ')}`.toLowerCase();
  const recommendedCriteria = inferCriteriaForQuestion(text);

  const options = cleanOptions.map((label, idx) =>
    buildOptionProfile(label, idx, cleanOptions.length, recommendedCriteria, text)
  );

  const isPermanent = /buy|marry|child|quit|sell|tattoo|surgery/.test(text);
  const reversibility = isPermanent
    ? {
        type: '1-WAY DOOR (HIGH STAKES)',
        pct: 25,
        desc: 'Harder to reverse without cost. Stress-test assumptions and negotiate safeguards first.',
      }
    : {
        type: '2-WAY DOOR (REVERSIBLE)',
        pct: 80,
        desc: 'You can course-correct in 6–12 months. Optimize for learning speed over perfection.',
      };

  const biases: { name: string; tip: string }[] = [];
  if (/years|already|spent|invested|time/.test(text)) {
    biases.push({
      name: 'SUNK COST FALLACY',
      tip: "Past time or money spent shouldn't dictate your future. Ask: 'If starting fresh today, would I choose this?'",
    });
  }
  if (/miss|chance|opportunity|regret|everyone/.test(text)) {
    biases.push({
      name: 'FOMO / SCARCITY BIAS',
      tip: 'Urgency can exaggerate upside. Verify whether this opportunity is truly rare or just well-marketed.',
    });
  }
  if (leaning === 'TIE' || /stuck|cant|can't|unsure/.test(text) || cleanOptions.length > 2) {
    biases.push({
      name: 'CHOICE OVERLOAD / PARALYSIS',
      tip: 'Comparing multiple close options often inflates indecision. Narrow down to your top 2 and run a time-boxed test.',
    });
  }
  if (biases.length < 2) {
    biases.push({
      name: 'STATUS QUO BIAS',
      tip: "We naturally overvalue what we already have. Make sure familiarity isn't masquerading as safety.",
    });
  }

  const optA = cleanOptions[0];
  const optB = cleanOptions[1];
  const isCareer = /job|startup|career|work|promot|quit|business|company/.test(text);
  const isMove = /move|city|relocate|country|travel|home|stay/.test(text);

  const hybridOption = isCareer
    ? {
        title: 'THE 30-DAY HYBRID TRIAL',
        desc: `Before committing fully, negotiate a 30-day advisory sprint or trial project around "${optA}" while keeping your baseline intact.`,
      }
    : isMove
    ? {
        title: 'THE 90-DAY SUBLET TEST',
        desc: "Don't lock into a 12-month lease immediately. Run a 60–90 day trial stay before burning bridges.",
      }
    : {
        title: 'THE PHASED MICRO-EXPERIMENT',
        desc: `Combine the strongest element of "${optA}" with the safety floor of "${optB}" in a 6-week capped experiment.`,
      };

  const horizons = [
    { horizon: '10 DAYS', baseScores: [45, 75, 65] },
    { horizon: '10 MONTHS', baseScores: [78, 60, 74] },
    { horizon: '10 YEARS', baseScores: [88, 65, 80] },
  ];

  const timeMachine = horizons.map((h, hIdx) => ({
    horizon: h.horizon,
    optionResults: cleanOptions.map((label, oIdx) => {
      const score = Math.max(
        20,
        Math.min(95, (h.baseScores[oIdx] ?? 68) + (oIdx > 2 ? ((oIdx + hIdx) % 3) * 4 - 4 : 0))
      );
      const note =
        hIdx === 0
          ? oIdx === 0
            ? `${label}: High adrenaline with early adjustment friction.`
            : `${label}: Familiar comfort and lower immediate disruption.`
          : hIdx === 1
          ? `${label}: New routines stabilize and early trade-offs become clear.`
          : `${label}: Long-term compounding if you commit deliberately.`;
      return { score, note };
    }),
  }));

  const lenses = {
    pragmatist: `THE PRAGMATIST: Strip away ego and compare downside protection across all ${cleanOptions.length} options. Pick the path with the cleanest 6-month runway.`,
    risktaker: `THE RISK-TAKER: Nobody looks back in 10 years wishing they played it safer on a reversible bet. Favor asymmetric upside like "${optA}".`,
    minimalist:
      'THE MINIMALIST: Which option creates fewer obligations, less mental clutter, and more ownership of your calendar?',
  };

  const premortem = [
    'Underestimated hidden time or energy cost in the first 90 days.',
    'Failed to set a clear 6-month checkpoint to course-correct.',
    'Let external expectations override your actual daily priorities.',
  ];

  return {
    dilemma,
    leaning,
    recommendedCriteria,
    options,
    reversibility,
    biases,
    hybridOption,
    timeMachine,
    lenses,
    premortem,
    source: 'OFFLINE_HEURISTIC',
  };
}
