import { DilemmaAnalysis } from '../types/dilemma';
import { getOptionLetter } from '../utils/scoring';

export type BlindSpotView = 'biases' | 'lenses' | 'devil' | 'premortem';
export type LensType = 'pragmatist' | 'risktaker' | 'minimalist';

interface BlindSpotLabProps {
  analysis: DilemmaAnalysis;
  view: BlindSpotView;
  lens: LensType;
  devilTarget: number;
  onChangeView: (view: BlindSpotView) => void;
  onChangeLens: (lens: LensType) => void;
  onChangeDevilTarget: (target: number) => void;
}

export function BlindSpotLab({
  analysis,
  view,
  lens,
  devilTarget,
  onChangeView,
  onChangeLens,
  onChangeDevilTarget,
}: BlindSpotLabProps) {
  const safeDevilIndex =
    devilTarget >= 0 && devilTarget < analysis.options.length ? devilTarget : 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3">
        <h3 className="font-pixel text-xs sm:text-sm">AI BLIND-SPOT LAB</h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChangeView('biases')}
            className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
              view === 'biases' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            BIAS CHECK
          </button>
          <button
            type="button"
            onClick={() => onChangeView('lenses')}
            className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
              view === 'lenses' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            3 LENSES
          </button>
          <button
            type="button"
            onClick={() => onChangeView('devil')}
            className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
              view === 'devil' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            DEVIL&apos;S ADVOCATE
          </button>
          <button
            type="button"
            onClick={() => onChangeView('premortem')}
            className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
              view === 'premortem'
                ? 'bg-black text-white'
                : 'bg-white text-black'
            }`}
          >
            PRE-MORTEM
          </button>
        </div>
      </div>

      {/* Sub-view 1: Cognitive Biases */}
      {view === 'biases' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.biases.map((b, idx) => (
            <div key={`${b.name}-${idx}`} className="border-2 border-black p-4 bg-white">
              <div className="font-pixel text-[10px] text-[#4c1d95] mb-1.5">
                ! {b.name}
              </div>
              <p className="text-xs font-bold leading-relaxed">{b.tip}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sub-view 2: Perspective Lenses */}
      {view === 'lenses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChangeLens('pragmatist')}
              className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
                lens === 'pragmatist'
                  ? 'bg-[#4c1d95] text-white'
                  : 'bg-white text-black'
              }`}
            >
              THE PRAGMATIST
            </button>
            <button
              type="button"
              onClick={() => onChangeLens('risktaker')}
              className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
                lens === 'risktaker'
                  ? 'bg-[#4c1d95] text-white'
                  : 'bg-white text-black'
              }`}
            >
              THE RISK-TAKER
            </button>
            <button
              type="button"
              onClick={() => onChangeLens('minimalist')}
              className={`brutal-btn px-3 py-1.5 font-pixel text-[10px] ${
                lens === 'minimalist'
                  ? 'bg-[#4c1d95] text-white'
                  : 'bg-white text-black'
              }`}
            >
              THE MINIMALIST
            </button>
          </div>
          <div className="border-2 border-black p-5 bg-white text-sm font-bold leading-relaxed">
            {analysis.lenses[lens]}
          </div>
        </div>
      )}

      {/* Sub-view 3: Devil's Advocate */}
      {view === 'devil' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {analysis.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onChangeDevilTarget(idx)}
                className={`brutal-btn px-3 py-1.5 text-[10px] font-pixel ${
                  safeDevilIndex === idx
                    ? 'bg-[#4c1d95] text-white'
                    : 'bg-white text-black'
                }`}
              >
                CHALLENGE {getOptionLetter(idx)}: {opt.label.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="border-2 border-black p-5 bg-white text-sm font-bold leading-relaxed">
            {analysis.options[safeDevilIndex]?.devilsAdvocate}
          </div>
        </div>
      )}

      {/* Sub-view 4: Pre-Mortem */}
      {view === 'premortem' && (
        <div className="border-2 border-black p-5 bg-black text-white space-y-3">
          <p className="text-xs text-white/85 font-bold">
            Assume 1 year from now, your choice failed. Top likely causes:
          </p>
          <ul className="space-y-2 text-xs">
            {analysis.premortem.map((p, i) => (
              <li key={i} className="border border-white/40 p-2.5 font-bold">
                0{i + 1}. {p}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
