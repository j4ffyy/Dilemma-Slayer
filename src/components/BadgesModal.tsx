import { useEffect } from 'react';
import { BADGE_DEFS } from '../hooks/usePlayerProgress';

interface BadgesModalProps {
  isOpen: boolean;
  unlockedIds: string[];
  onClose: () => void;
}

export function BadgesModal({ isOpen, unlockedIds, onClose }: BadgesModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badges-modal-title"
    >
      <div className="brutal-box max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
          <h3 id="badges-modal-title" className="font-pixel text-xs sm:text-sm">
            UNLOCKABLE PIXEL BADGES
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="brutal-btn bg-black text-white px-3 py-1 font-pixel text-xs"
          >
            X
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {BADGE_DEFS.map((b) => {
            const unlocked = unlockedIds.includes(b.id);
            return (
              <div
                key={b.id}
                className={`border-2 border-black p-4 ${
                  unlocked
                    ? 'bg-[#4c1d95] text-white'
                    : 'bg-white text-black opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-pixel text-[11px]">{b.name}</span>
                  <span
                    className={`font-pixel text-[9px] px-1.5 py-0.5 border shrink-0 ${
                      unlocked
                        ? 'border-white bg-black text-white'
                        : 'border-black'
                    }`}
                  >
                    {unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>
                <p className="text-xs font-bold">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
