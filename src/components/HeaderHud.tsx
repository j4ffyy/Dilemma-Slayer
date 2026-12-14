import { BookOpen, Cpu } from 'lucide-react';
import { DemoQuotaStatus, LevelDef } from '../types/dilemma';

interface HeaderHudProps {
  levelInfo: LevelDef;
  xp: number;
  badgeCount: number;
  totalBadges: number;
  logCount: number;
  isGeminiMode: boolean;
  activeModel: string;
  hasUserKey: boolean;
  demoQuota: DemoQuotaStatus;
  onOpenBadges: () => void;
  onOpenLog: () => void;
  onOpenApiGuide: () => void;
  onOpenEngineSettings: () => void;
}

export function HeaderHud({
  levelInfo,
  xp,
  badgeCount,
  totalBadges,
  logCount,
  isGeminiMode,
  activeModel,
  hasUserKey,
  demoQuota,
  onOpenBadges,
  onOpenLog,
  onOpenApiGuide,
  onOpenEngineSettings,
}: HeaderHudProps) {
  const engineButtonLabel = !isGeminiMode
    ? 'HEURISTIC'
    : hasUserKey
    ? 'GEMINI · OWN KEY'
    : `GEMINI · ${demoQuota.remaining}/${demoQuota.limit} LEFT`;

  return (
    <header className="bg-black text-white border-b-4 border-white px-4 py-3">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <svg
            className="w-8 h-8 shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect x="7" y="1" width="2" height="12" fill="#FFFFFF" />
            <rect x="3" y="13" width="10" height="2" fill="#FFFFFF" />
            <rect x="2" y="3" width="12" height="2" fill="#5B21B6" />
            <rect x="1" y="5" width="4" height="1" fill="#FFFFFF" />
            <rect x="1" y="6" width="4" height="3" fill="#5B21B6" />
            <rect x="11" y="5" width="4" height="1" fill="#FFFFFF" />
            <rect x="11" y="6" width="4" height="3" fill="#5B21B6" />
          </svg>
          <div>
            <h1 className="font-pixel text-sm text-white tracking-wider">
              DILEMMA SLAYER
            </h1>
            <p className="text-[11px] text-white/75">
              8-BIT DECISION ENGINE<span className="pixel-blink">_</span>
            </p>
          </div>
        </div>

        {/* Compact Player HUD + API Guide + Engine Settings */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#4c1d95] border-2 border-white px-3 py-1.5 flex items-center gap-2.5">
            <span className="font-pixel text-[10px] text-white">
              LV.{levelInfo.level} {levelInfo.title}
            </span>
            <span className="text-[11px] font-bold text-white/90 tabular-nums">
              {xp} XP
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenBadges}
            className="brutal-btn bg-white text-black px-2.5 py-1.5 font-pixel text-[10px] whitespace-nowrap"
          >
            BADGES ({badgeCount}/{totalBadges})
          </button>

          <button
            type="button"
            onClick={onOpenLog}
            className="brutal-btn bg-[#5b21b6] text-white border-white px-2.5 py-1.5 font-pixel text-[10px] whitespace-nowrap"
          >
            LOG ({logCount})
          </button>

          <button
            type="button"
            onClick={onOpenApiGuide}
            className="brutal-btn bg-black text-white border-white px-2.5 py-1.5 font-pixel text-[10px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>API GUIDE</span>
          </button>

          <button
            type="button"
            onClick={onOpenEngineSettings}
            title={`Model: ${activeModel}`}
            className={`brutal-btn px-2.5 py-1.5 font-pixel text-[10px] flex items-center gap-1.5 whitespace-nowrap ${
              isGeminiMode
                ? 'bg-white text-black border-white'
                : 'bg-black text-white border-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span>{engineButtonLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
