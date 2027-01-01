import { useState } from 'react';
import { Play, Pause, RotateCcw, CircleDot, Square, BarChart3 } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import { reelRecorder } from '../engine/reelRecorder';
import { formatDistance } from '../engine/stageRenderer';
import TripSummaryModal from './TripSummaryModal';

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function TimelineBar({ readOnly = false }) {
  const trip = useTripStore((s) => s.trip);
  const isPlaying = useTripStore((s) => s.isPlaying);
  const isRecording = useTripStore((s) => s.isRecording);
  const currentTime = useTripStore((s) => s.currentTime);
  const totalDuration = useTripStore((s) => s.totalDuration);
  const setIsPlaying = useTripStore((s) => s.setIsPlaying);
  const setCurrentTime = useTripStore((s) => s.setCurrentTime);
  const updateTripField = useTripStore((s) => s.updateTripField);
  const triggerRecordReel = useTripStore((s) => s.triggerRecordReel);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const totalKm = (trip.legs || []).reduce((sum, l) => sum + (Number(l.distanceKm) || 0), 0);
  const totalDays = Math.max(1, ...(trip.stops || []).map((s) => s.day || 1));
  const pct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  const handleTogglePlay = () => {
    if (isRecording) return;
    if (currentTime >= totalDuration - 0.1) {
      setCurrentTime(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleRestart = () => {
    if (isRecording) return;
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleStopRecording = () => {
    reelRecorder.stop();
  };

  return (
    <div className="h-16 px-4 border-t border-white/[0.08] bg-[#090d18]/95 backdrop-blur-xl flex items-center gap-4 shrink-0">
      {/* Transport Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={isRecording}
          className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-95 transition disabled:opacity-40 cursor-pointer"
          title={isPlaying ? 'Pause' : 'Play journey'}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={handleRestart}
          disabled={isRecording}
          className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 flex items-center justify-center transition disabled:opacity-40 cursor-pointer"
          title="Restart animation"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Scrubbable Progress Track */}
      <div className="flex-1 flex flex-col gap-1 min-w-[90px]">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-slate-400 whitespace-nowrap overflow-hidden">
          <span className="shrink-0">
            {fmtTime(currentTime)} <span className="text-slate-600">/</span> {fmtTime(totalDuration)}
          </span>
          <span className="hidden xl:inline text-slate-400 truncate">
            {totalDays} {totalDays === 1 ? 'day' : 'days'} · {trip.stops.length} stops ·{' '}
            <span className="text-amber-300 font-semibold">{formatDistance(totalKm, trip.unit)}</span>
          </span>
        </div>

        <div className="relative flex items-center">
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden pointer-events-none">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-400 rounded-full"
              style={{ width: `${pct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0.1, totalDuration)}
            step={0.05}
            value={currentTime}
            disabled={isRecording}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            className="absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {/* Speed, Trip Summary & Record Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setSummaryOpen(true)}
          disabled={isRecording}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
          title="View Trip Summary"
        >
          <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Trip Summary</span>
        </button>

        <div className="hidden md:flex items-center rounded-xl bg-white/[0.04] border border-white/10 p-0.5">
          {[0.75, 1, 1.5, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              disabled={isRecording}
              onClick={() => updateTripField('speed', sp)}
              className={`px-2 py-1 rounded-lg text-[11px] font-mono-num font-semibold transition cursor-pointer ${
                (trip.speed || 1) === sp
                  ? 'bg-white/15 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>

        {!readOnly && (
          isRecording ? (
            <button
              type="button"
              onClick={handleStopRecording}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" /> Stop Rec
            </button>
          ) : (
            <button
              type="button"
              onClick={triggerRecordReel}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-semibold transition cursor-pointer"
            >
              <CircleDot className="w-3.5 h-3.5 text-rose-400" /> Record Reel
            </button>
          )
        )}
      </div>

      <TripSummaryModal open={summaryOpen} onClose={() => setSummaryOpen(false)} />
    </div>
  );
}
