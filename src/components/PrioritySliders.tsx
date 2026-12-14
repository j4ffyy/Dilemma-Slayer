import { useState } from 'react';
import { CriterionWeight } from '../types/dilemma';

interface PrioritySlidersProps {
  criteria: CriterionWeight[];
  showAll: boolean;
  weightsModified: boolean;
  onToggleShowAll: () => void;
  onUpdateWeight: (id: CriterionWeight['id'], value: number) => void;
  onAddCriterion: (label: string) => void;
  onRemoveCriterion: (id: CriterionWeight['id']) => void;
  onResetWeights: () => void;
}

export function PrioritySliders({
  criteria,
  showAll,
  weightsModified,
  onToggleShowAll,
  onUpdateWeight,
  onAddCriterion,
  onRemoveCriterion,
  onResetWeights,
}: PrioritySlidersProps) {
  const [newLabel, setNewLabel] = useState('');
  const visible = showAll ? criteria : criteria.slice(0, 3);

  const handleAdd = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    onAddCriterion(trimmed);
    setNewLabel('');
  };

  return (
    <div className="brutal-box p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b-2 border-black pb-2">
        <div className="flex items-center gap-2">
          <span className="font-pixel text-[10px]">PRIORITY WEIGHTS</span>
          {!weightsModified && (
            <span className="bg-[#4c1d95] text-white font-pixel text-[8px] px-1.5 py-0.5">
              AUTO-TUNED
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {weightsModified && (
            <button
              type="button"
              onClick={onResetWeights}
              className="text-[11px] font-bold underline text-black/70 hover:text-black cursor-pointer"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={onToggleShowAll}
            className="text-[11px] font-bold underline text-[#4c1d95] cursor-pointer"
          >
            {showAll ? 'Show top 3' : `Show all ${criteria.length}`}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((c) => (
          <div key={c.id}>
            <div className="flex justify-between items-center gap-2 text-xs font-bold mb-1">
              <span className="truncate">{c.label}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-pixel text-[10px] tabular-nums">
                  {c.weight}/10
                </span>
                {c.isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCriterion(c.id)}
                    aria-label={`Remove ${c.label}`}
                    className="font-pixel text-[9px] text-black/60 hover:text-black cursor-pointer"
                  >
                    x
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={c.weight}
              aria-label={c.label}
              className="pixel-slider"
              onChange={(e) => onUpdateWeight(c.id, parseInt(e.target.value, 10))}
            />
          </div>
        ))}
      </div>

      {showAll && criteria.length < 7 && (
        <div className="flex gap-2 mt-4 pt-3 border-t-2 border-black/15">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add custom criterion..."
            className="w-full border border-black px-2.5 py-1 text-xs font-bold"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="brutal-btn bg-[#4c1d95] text-white px-3 py-1 font-pixel text-[10px] shrink-0"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
