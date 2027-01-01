import { Download, RotateCcw, Square, X, CheckCircle2, Lock, Save, Loader2 } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import { useAuthStore } from '../store/useAuthStore';
import { reelRecorder } from '../engine/reelRecorder';

export default function ExportModal() {
  const trip = useTripStore((s) => s.trip);
  const isRecording = useTripStore((s) => s.isRecording);
  const currentTime = useTripStore((s) => s.currentTime);
  const totalDuration = useTripStore((s) => s.totalDuration);
  const recordedVideo = useTripStore((s) => s.recordedVideo);
  const exportModalOpen = useTripStore((s) => s.exportModalOpen);
  const saving = useTripStore((s) => s.saving);
  const setExportModalOpen = useTripStore((s) => s.setExportModalOpen);
  const triggerRecordReel = useTripStore((s) => s.triggerRecordReel);
  const saveTripToCloud = useTripStore((s) => s.saveTripToCloud);

  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  if (!exportModalOpen) return null;

  const pct = totalDuration > 0 ? Math.min(100, Math.round((currentTime / totalDuration) * 100)) : 0;

  // Non-blocking floating HUD while recording so you can watch the 3D map animate live!
  if (isRecording) {
    return (
      <div className="fixed bottom-20 right-5 z-40 w-72 rounded-2xl studio-glass p-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)] border border-rose-500/40">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            Capturing {trip.exportQuality === '720p' ? '720p HD' : '1080p Full HD'}...
          </div>
          <span className="text-xs font-mono-num text-amber-300 font-bold">{pct}%</span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
          <div
            className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-sky-400 transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            {trip.aspectRatio} · Map + HUD + Audio
          </span>
          <button
            type="button"
            onClick={() => reelRecorder.stop()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" /> Finish Now
          </button>
        </div>
      </div>
    );
  }

  if (!recordedVideo) return null;

  const safeFilename =
    (trip.title || 'travel-duo-reel')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + `.${recordedVideo.ext}`;

  const promptAuthForExport = () => {
    openAuthModal({
      mode: 'register',
      reason: 'Create a free account (or sign in) to download your recorded HD Reel and save trips.',
    });
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-3xl studio-glass border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-white">Your Travel Reel is Ready</h3>
              <p className="text-xs text-slate-400">
                {trip.aspectRatio} · {recordedVideo.label} · {recordedVideo.sizeMb} MB
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExportModalOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Video Preview (Guests can preview freely; browser download menu disabled until signed in) */}
        <div className="p-5 bg-black/40 flex flex-col items-center justify-center gap-3">
          <video
            src={recordedVideo.url}
            controls
            controlsList={!user ? 'nodownload' : undefined}
            onContextMenu={(e) => {
              if (!user) e.preventDefault();
            }}
            autoPlay
            loop
            playsInline
            className="max-h-[48vh] rounded-2xl border border-white/10 shadow-2xl bg-black"
          />

          {!user && (
            <div className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
              <span className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Sign up or sign in to export & download this HD Reel (your recording won’t be lost!).
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={triggerRecordReel}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Record Again
          </button>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={saveTripToCloud}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-100 transition cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" /> : <Save className="w-3.5 h-3.5 text-sky-400" />}
                  Save Trip
                </button>
                <a
                  href={recordedVideo.url}
                  download={safeFilename}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 text-xs font-bold shadow-[0_0_25px_rgba(245,158,11,0.35)] hover:brightness-110 transition"
                >
                  <Download className="w-4 h-4" /> Download Reel (.{recordedVideo.ext})
                </a>
              </>
            ) : (
              <button
                type="button"
                onClick={promptAuthForExport}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 text-xs font-bold shadow-[0_0_25px_rgba(245,158,11,0.35)] hover:brightness-110 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" /> Create Account to Export (.{recordedVideo.ext})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
