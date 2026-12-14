import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, KeyRound, ShieldAlert } from 'lucide-react';
import { useEffect } from 'react';
import { DemoQuotaStatus } from '../types/dilemma';

interface ApiGuideModalProps {
  isOpen: boolean;
  demoQuota: DemoQuotaStatus;
  hasUserKey: boolean;
  onOpenSettings: () => void;
  onClose: () => void;
}

export function ApiGuideModal({
  isOpen,
  demoQuota,
  hasUserKey,
  onOpenSettings,
  onClose,
}: ApiGuideModalProps) {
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
      aria-labelledby="api-guide-title"
    >
      <div className="brutal-box max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#4c1d95]" />
            <h3 id="api-guide-title" className="font-pixel text-xs sm:text-sm">
              API KEY &amp; SECURITY GUIDE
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

        {/* Tier Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="border-2 border-black p-3.5 bg-white">
            <div className="font-pixel text-[9px] bg-black text-white inline-block px-2 py-0.5 mb-2">
              FREE DEMO TIER
            </div>
            <p className="text-xs font-bold leading-relaxed">
              Up to <span className="text-[#4c1d95]">{demoQuota.limit} Gemini analyses / day</span>{' '}
              without adding a key ({demoQuota.remaining}/{demoQuota.limit} left today).
              Offline Heuristic mode is always unlimited.
            </p>
          </div>

          <div className="border-2 border-black p-3.5 bg-[#4c1d95] text-white">
            <div className="font-pixel text-[9px] bg-black text-white inline-block px-2 py-0.5 mb-2">
              YOUR OWN KEY (BYOK)
            </div>
            <p className="text-xs font-bold leading-relaxed">
              {hasUserKey
                ? 'Active! Your own Gemini API key is loaded for unlimited analyses.'
                : 'Add your own free Gemini API key to unlock unlimited daily analyses and auto-fills.'}
            </p>
          </div>
        </div>

        {/* Where to get & paste your key */}
        <div className="border-2 border-black p-4 bg-white space-y-3">
          <div className="flex items-center gap-2 border-b border-black/15 pb-2">
            <KeyRound className="w-4 h-4 text-[#4c1d95]" />
            <h4 className="font-pixel text-[10px]">
              WHERE TO GET &amp; PUT YOUR API KEY
            </h4>
          </div>
          <ol className="space-y-2 text-xs font-bold leading-relaxed list-decimal pl-4">
            <li>
              Visit Google AI Studio (
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#4c1d95] inline-flex items-center gap-1"
              >
                aistudio.google.com/apikey
                <ExternalLink className="w-3 h-3 inline" />
              </a>
              ), sign in, and click <strong>Create API key</strong> on a free-tier project.
            </li>
            <li>
              Click <strong>ENGINE</strong> in the top bar (or <strong>OPEN ENGINE SETTINGS</strong> below) and paste your key into the{' '}
              <strong>Your Gemini API Key</strong> box.
            </li>
            <li>
              Keep <strong>Memory Only (Recommended)</strong> selected unless you are on a trusted private device, then click <strong>TEST CONNECTION</strong> &rarr; <strong>SAVE &amp; APPLY</strong>.
            </li>
          </ol>
        </div>

        {/* Security Do's and Don'ts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border-2 border-black p-4 bg-red-700 text-white space-y-2.5">
            <div className="flex items-center gap-2 font-pixel text-[10px] text-white">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>NEVER DO OR SHARE</span>
            </div>
            <ul className="space-y-2 text-xs font-bold leading-relaxed text-white">
              <li>&bull; Never share your key in screenshots, Discord, Slack, emails, or URLs.</li>
              <li>&bull; Never commit a key or <code className="bg-black/30 px-1">.env</code> file to GitHub or public repos.</li>
              <li>&bull; Never choose &ldquo;Remember on Device&rdquo; on public, school, or shared computers.</li>
              <li>&bull; Never attach unlimited billing without a monthly budget cap in Google Cloud.</li>
            </ul>
          </div>

          <div className="border-2 border-black p-4 bg-green-700 text-white space-y-2.5">
            <div className="flex items-center gap-2 font-pixel text-[10px] text-white">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>BEST SAFETY HABITS</span>
            </div>
            <ul className="space-y-2 text-xs font-bold leading-relaxed text-white">
              <li>&bull; Restrict your key in Google Cloud Console to only the <strong>Generative Language API</strong>.</li>
              <li>&bull; Prefer <strong>Memory Only</strong> or <strong>Tab Session</strong> mode; both wipe automatically when closed.</li>
              <li>&bull; If your key ever leaks, immediately <strong>delete/revoke</strong> it in Google AI Studio and create a new one.</li>
              <li>&bull; Use <strong>Offline Heuristic</strong> mode if you want 100% local analysis with zero network calls.</li>
            </ul>
          </div>
        </div>

        {/* Server Handling Note */}
        <div className="border-2 border-black p-3 bg-white text-xs font-bold flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#4c1d95] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>How this app handles your key:</strong> When you supply your own key, the browser sends it over HTTPS strictly to proxy your Gemini call and never logs, saves, or shares it on the server.
          </p>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-black/15">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="brutal-btn bg-[#4c1d95] text-white px-4 py-2 font-pixel text-[10px]"
          >
            OPEN ENGINE SETTINGS &rarr;
          </button>

          <button
            type="button"
            onClick={onClose}
            className="brutal-btn bg-white text-black px-4 py-2 font-pixel text-[10px]"
          >
            GOT IT
          </button>
        </div>
      </div>
    </div>
  );
}
