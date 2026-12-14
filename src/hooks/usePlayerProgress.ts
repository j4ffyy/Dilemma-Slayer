import { useCallback, useEffect, useState } from 'react';
import {
  BadgeDef,
  DecisionLogEntry,
  LevelDef,
  PlayerProgress,
} from '../types/dilemma';

export const LEVELS: LevelDef[] = [
  { level: 1, title: 'NOVICE', minXp: 0 },
  { level: 2, title: 'COIN FLIPPER', minXp: 100 },
  { level: 3, title: 'BIAS BUSTER', minXp: 250 },
  { level: 4, title: 'STRATEGIST', minXp: 450 },
  { level: 5, title: 'GRAND TIEBREAKER', minXp: 700 },
];

export const BADGE_DEFS: BadgeDef[] = [
  {
    id: 'first_analysis',
    name: 'FIRST SPARK',
    desc: 'Run your first decision analysis.',
  },
  {
    id: 'gut_truster',
    name: 'GUT TRUSTER',
    desc: 'Complete a Coin-Flip Regret Test.',
  },
  {
    id: 'option_c',
    name: 'OUTSIDE THE BOX',
    desc: 'Adopt a Hidden Option C compromise.',
  },
  {
    id: 'devil_challenger',
    name: "DEVIL'S CHALLENGER",
    desc: 'Inspect the Blind-Spot Lab.',
  },
  {
    id: 'decider',
    name: 'TIE BREAKER',
    desc: 'Lock in a final decision to your Log.',
  },
  {
    id: 'hindsight',
    name: 'HINDSIGHT 20/20',
    desc: 'Complete a Hindsight Check on a past decision.',
  },
];

const STORAGE_KEY = 'tiebreaker_player';

export function getLevelInfo(xp: number): LevelDef {
  let current = LEVELS[0];
  for (const lvl of LEVELS) {
    if (xp >= lvl.minXp) {
      current = lvl;
    }
  }
  return current;
}

function loadInitialProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { xp: 0, badges: [], logs: [] };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return { xp: 0, badges: [], logs: [] };
  }
}

export interface ToastState {
  title: string;
  msg: string;
}

export function usePlayerProgress() {
  const [player, setPlayer] = useState<PlayerProgress>(loadInitialProgress);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
    } catch {
      // Ignore storage quota errors
    }
  }, [player]);

  const showToast = useCallback((title: string, msg: string) => {
    setToast({ title, msg });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const awardXP = useCallback(
    (amount: number, toastMessage?: string | null) => {
      setPlayer((prev) => {
        const oldLevel = getLevelInfo(prev.xp).level;
        const nextXp = prev.xp + amount;
        const newLevel = getLevelInfo(nextXp);
        if (newLevel.level > oldLevel) {
          setToast({
            title: `LEVEL UP! LV.${newLevel.level}`,
            msg: `You are now ${newLevel.title}!`,
          });
        } else if (toastMessage) {
          setToast({ title: 'UPDATED', msg: toastMessage });
        }
        return { ...prev, xp: nextXp };
      });
    },
    []
  );

  const unlockBadge = useCallback((id: string) => {
    setPlayer((prev) => {
      if (prev.badges.includes(id)) return prev;
      const badge = BADGE_DEFS.find((b) => b.id === id);
      if (badge) {
        setToast({ title: 'BADGE UNLOCKED!', msg: badge.name });
      }
      return { ...prev, badges: [...prev.badges, id] };
    });
  }, []);

  const addDecisionLog = useCallback((dilemma: string, chosen: string) => {
    const entry: DecisionLogEntry = {
      id: Date.now(),
      date: new Date().toLocaleDateString(),
      dilemma,
      chosen,
      hindsight: null,
    };
    setPlayer((prev) => ({
      ...prev,
      logs: [entry, ...prev.logs],
    }));
  }, []);

  const setLogHindsight = useCallback(
    (
      id: number,
      status: 'Good Call' | 'Lesson Learned',
      note?: string
    ) => {
      const trimmedNote = note?.trim();
      setPlayer((prev) => ({
        ...prev,
        logs: prev.logs.map((entry) =>
          entry.id === id && !entry.hindsight
            ? {
                ...entry,
                hindsight: status,
                ...(trimmedNote ? { hindsightNote: trimmedNote } : {}),
              }
            : entry
        ),
      }));
    },
    []
  );

  const deleteDecisionLog = useCallback((id: number) => {
    setPlayer((prev) => ({
      ...prev,
      logs: prev.logs.filter((entry) => entry.id !== id),
    }));
  }, []);

  const levelInfo = getLevelInfo(player.xp);

  return {
    player,
    levelInfo,
    toast,
    showToast,
    awardXP,
    unlockBadge,
    addDecisionLog,
    setLogHindsight,
    deleteDecisionLog,
  };
}
