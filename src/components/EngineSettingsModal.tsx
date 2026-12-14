import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GEMINI_MODELS,
  testServerGeminiConnection,
} from '../services/geminiService';
import {
  DemoQuotaStatus,
  EngineMode,
  EngineSettings,
  KeyStorageMode,
} from '../types/dilemma';

interface EngineSettingsModalProps {
  isOpen: boolean;
  settings: EngineSettings;
  userApiKey: string;
  serverConfigured: boolean | null;
  demoQuota: DemoQuotaStatus;
  onSave: (nextSettings: EngineSettings, nextUserKey: string) => void;
  onOpenGuide: () => void;
  onClose: () => void;
}

export function EngineSettingsModal({
  isOpen,
  settings,
  userApiKey,
  serverConfigured,
  demoQuota,
  onSave,
  onOpenGuide,
  onClose,
}: EngineSettingsModalProps) {
  const [mode, setMode] = useState<EngineMode>(settings.mode);
  const [model, setModel] = useState(settings.model);
  const [keyStorage, setKeyStorage] = useState<KeyStorageMode>(
    settings.keyStorage
  );
  const [keyDraft, setKeyDraft] = useState(userApiKey);
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedDraft = keyDraft.trim();

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    const res = await testServerGeminiConnection(model, trimmedDraft);
    setIsTesting(false);
    setTestResult({ ok: res.ok, message: res.message });
  };

  const handleSave = () => {
    onSave({ mode, model, keyStorage }, trimmedDraft);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="engine-modal-title"
    >
      <div className="brutal-box max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#4c1d95]" />
            <h3 id="engine-modal-title" className="font-pixel text-xs sm:text-sm">
              ENGINE &amp; API KEY SETTINGS
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="brutal-btn bg-black text-white px-3 py-1 font-pixel text-xs"
          >
            X
          </button>
        </div>

        {/* Tier & Quota Summary */}
        <div className="border-2 border-black p-3 bg-[#4c1d95]/10 text-xs font-bold leading-relaxed flex flex-wrap items-center justify-between gap-2">
          <div>
            {mode === 'heuristic' ? (
              <span>OFFLINE HEURISTIC: Unlimited local scoring with zero API calls.</span>
            ) : trimmedDraft ? (
              <span className="text-[#4c1d95]">
                OWN API KEY MODE: Unlimited Gemini analyses using your personal key.
              </span>
            ) : (
              <span>
                FREE DEMO TIER: {demoQuota.remaining} of {demoQuota.limit} Gemini
                analyses remaining today. Add your own key below for unlimited runs.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGuide();
            }}
            className="brutal-btn bg-white text-black px-2.5 py-1 font-pixel text-[9px] flex items-center gap-1 shrink-0"
          >
            <BookOpen className="w-3 h-3" />
            <span>API &amp; SAFETY GUIDE</span>
          </button>
        </div>

        {/* Engine Choice */}
        <div className="space-y-2">
          <span className="block font-pixel text-[10px]">DECISION ENGINE</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('gemini')}
              className={`brutal-btn p-3 text-left ${
                mode === 'gemini'
                  ? 'bg-[#4c1d95] text-white'
                  : 'bg-white text-black'
              }`}
            >
              <div className="font-pixel text-[9px] mb-1">
                LIVE GEMINI AI
              </div>
              <div className="text-[11px] font-bold opacity-90">
                Free demo ({demoQuota.limit}/day) or unlimited with your key.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('heuristic')}
              className={`brutal-btn p-3 text-left ${
                mode === 'heuristic'
                  ? 'bg-black text-white'
                  : 'bg-white text-black'
              }`}
            >
              <div className="font-pixel text-[9px] mb-1">
                OFFLINE HEURISTIC
              </div>
              <div className="text-[11px] font-bold opacity-90">
                Instant local rules, unlimited, zero API needed.
              </div>
            </button>
          </div>
        </div>

        {serverConfigured === false && !trimmedDraft && (
          <div className="border-2 border-black p-3 bg-black text-white text-xs font-bold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              The shared server demo key is currently unavailable. Add your own free
              Gemini API key below or switch to Offline Heuristic.
            </span>
          </div>
        )}

        {/* Optional BYOK Section */}
        <div className="border-2 border-black p-4 bg-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="byok-api-key-input"
              className="flex items-center gap-1.5 font-pixel text-[10px]"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#4c1d95]" />
              <span>YOUR GEMINI API KEY (OPTIONAL)</span>
            </label>
            {trimmedDraft && (
              <button
                type="button"
                onClick={() => {
                  setKeyDraft('');
                  setTestResult(null);
                }}
                className="text-[11px] font-bold underline flex items-center gap-1 text-black/75 hover:text-black cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear key (use {demoQuota.limit}/day demo)</span>
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <input
              id="byok-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={keyDraft}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setKeyDraft(e.target.value);
                setTestResult(null);
              }}
              placeholder="Paste AIza... to unlock unlimited Gemini runs"
              className="w-full border-2 border-black px-3 py-2 text-xs font-bold focus:outline-none focus:bg-[#4c1d95] focus:text-white"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="brutal-btn bg-white text-black px-3 py-2 shrink-0"
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Key Storage Scope */}
          <div className="space-y-1.5">
            <span className="block font-pixel text-[9px] text-black/80">
              WHERE TO KEEP YOUR KEY IN THIS BROWSER
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setKeyStorage('memory')}
                className={`border-2 border-black px-2.5 py-2 text-left text-[11px] font-bold cursor-pointer ${
                  keyStorage === 'memory'
                    ? 'bg-[#4c1d95] text-white'
                    : 'bg-white text-black'
                }`}
              >
                <div>Memory Only</div>
                <div className="text-[10px] opacity-80">Safest · wipes on close</div>
              </button>

              <button
                type="button"
                onClick={() => setKeyStorage('session')}
                className={`border-2 border-black px-2.5 py-2 text-left text-[11px] font-bold cursor-pointer ${
                  keyStorage === 'session'
                    ? 'bg-[#4c1d95] text-white'
                    : 'bg-white text-black'
                }`}
              >
                <div>This Tab Session</div>
                <div className="text-[10px] opacity-80">Survives refresh only</div>
              </button>

              <button
                type="button"
                onClick={() => setKeyStorage('local')}
                className={`border-2 border-black px-2.5 py-2 text-left text-[11px] font-bold cursor-pointer ${
                  keyStorage === 'local'
                    ? 'bg-[#4c1d95] text-white'
                    : 'bg-white text-black'
                }`}
              >
                <div>Save on Device</div>
                <div className="text-[10px] opacity-80">Private devices only</div>
              </button>
            </div>
          </div>

          {keyStorage === 'local' && (
            <div className="border-2 border-black p-2.5 bg-black text-white text-[11px] font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Security notice: Do not save your key on public or shared computers—browser extensions or scripts can read localStorage.
              </span>
            </div>
          )}
        </div>

        {/* Model Selector */}
        <div className="space-y-2">
          <label
            htmlFor="gemini-model-select"
            className="block font-pixel text-[10px]"
          >
            GEMINI MODEL
          </label>
          <select
            id="gemini-model-select"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setTestResult(null);
            }}
            className="w-full border-2 border-black p-2.5 text-xs font-bold bg-white focus:outline-none"
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.note}
              </option>
            ))}
          </select>
        </div>

        {testResult && (
          <div
            className={`border-2 border-black p-3 text-xs font-bold flex items-start gap-2 ${
              testResult.ok
                ? 'bg-[#4c1d95] text-white'
                : 'bg-black text-white'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-black/15">
          <button
            type="button"
            onClick={handleTest}
            disabled={isTesting}
            className="brutal-btn bg-white text-black px-3.5 py-2 font-pixel text-[10px]"
          >
            {isTesting
              ? 'TESTING...'
              : trimmedDraft
              ? 'TEST MY KEY'
              : 'TEST DEMO CONNECTION'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="brutal-btn bg-[#4c1d95] text-white px-5 py-2 font-pixel text-[10px]"
          >
            SAVE &amp; APPLY
          </button>
        </div>
      </div>
    </div>
  );
}
