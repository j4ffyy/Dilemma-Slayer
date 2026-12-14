import { Download, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DecisionLogEntry } from '../types/dilemma';

interface LogModalProps {
  isOpen: boolean;
  logs: DecisionLogEntry[];
  onSetHindsight: (
    id: number,
    status: 'Good Call' | 'Lesson Learned',
    note?: string
  ) => void;
  onDeleteLog: (id: number) => void;
  onClose: () => void;
}

type LogFilter = 'ALL' | 'PENDING' | 'REVIEWED';

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function LogModal({
  isOpen,
  logs,
  onSetHindsight,
  onDeleteLog,
  onClose,
}: LogModalProps) {
  const [filter, setFilter] = useState<LogFilter>('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredLogs = logs.filter((l) => {
    if (filter === 'PENDING') return l.hindsight === null;
    if (filter === 'REVIEWED') return l.hindsight !== null;
    return true;
  });

  const handleExportJson = () => {
    downloadFile(
      'dilemma-slayer-log.json',
      JSON.stringify(logs, null, 2),
      'application/json'
    );
  };

  const handleExportMarkdown = () => {
    const md = [
      '# DILEMMA SLAYER — Decision Log',
      '',
      ...logs.map((l) => {
        const lines = [
          `## ${l.date} — Chose: ${l.chosen}`,
          `- **Dilemma:** ${l.dilemma}`,
          `- **Hindsight:** ${l.hindsight ?? 'Pending'}`,
        ];
        if (l.hindsightNote) {
          lines.push(`- **Notes:** ${l.hindsightNote}`);
        }
        return lines.join('\n');
      }),
    ].join('\n\n');

    downloadFile('dilemma-slayer-log.md', md, 'text/markdown');
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
    >
      <div className="brutal-box max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <h3 id="log-modal-title" className="font-pixel text-xs sm:text-sm">
            DECISION LOG &amp; HINDSIGHT
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="brutal-btn bg-black text-white px-3 py-1 font-pixel text-xs"
          >
            X
          </button>
        </div>

        {/* Filter & Export Controls */}
        {logs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {(['ALL', 'PENDING', 'REVIEWED'] as LogFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`brutal-btn px-2.5 py-1 font-pixel text-[9px] ${
                    filter === f
                      ? 'bg-[#4c1d95] text-white'
                      : 'bg-white text-black'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="brutal-btn bg-white text-black px-2.5 py-1 font-pixel text-[9px] flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>MD</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="brutal-btn bg-white text-black px-2.5 py-1 font-pixel text-[9px] flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {filteredLogs.length === 0 ? (
            <p className="text-xs font-bold p-4 border-2 border-black">
              {logs.length === 0
                ? 'No decisions locked in yet. Analyze a dilemma and click CHOOSE A or B to build your track record.'
                : 'No log entries match this filter.'}
            </p>
          ) : (
            filteredLogs.map((l) => (
              <div
                key={l.id}
                className="border-2 border-black p-4 bg-white space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-black text-white font-pixel text-[10px] px-2 py-0.5">
                      {l.date}
                    </span>
                    <span className="bg-[#4c1d95] text-white font-pixel text-[10px] px-2 py-0.5">
                      CHOSE: {l.chosen.toUpperCase()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLog(l.id)}
                    aria-label="Delete log entry"
                    className="text-black/60 hover:text-black cursor-pointer p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs font-bold">{l.dilemma}</p>

                <div className="pt-2 border-t border-black/20 space-y-2">
                  {l.hindsight ? (
                    <div className="space-y-1">
                      <span className="font-pixel text-[10px] text-[#4c1d95] block">
                        HINDSIGHT: {l.hindsight.toUpperCase()}
                      </span>
                      {l.hindsightNote && (
                        <p className="text-xs font-bold text-black/80">
                          Note: {l.hindsightNote}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={noteDrafts[l.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [l.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional outcome note (what happened?)..."
                        className="w-full border border-black px-2.5 py-1.5 text-xs font-bold"
                      />
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-[11px] font-bold">
                          HINDSIGHT CHECK:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onSetHindsight(l.id, 'Good Call', noteDrafts[l.id])
                          }
                          className="brutal-btn bg-[#4c1d95] text-white px-2 py-1 font-pixel text-[9px]"
                        >
                          GOOD CALL
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetHindsight(
                              l.id,
                              'Lesson Learned',
                              noteDrafts[l.id]
                            )
                          }
                          className="brutal-btn bg-black text-white px-2 py-1 font-pixel text-[9px]"
                        >
                          LESSON LEARNED
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
