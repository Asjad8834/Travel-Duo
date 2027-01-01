import { useEffect, useRef } from 'react';
import { Route, Palette, Video, Film, CircleDot, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import MapStage from '../components/MapStage';
import RoutePanel from '../components/RoutePanel';
import StyleCameraPanel from '../components/StyleCameraPanel';
import TimelineBar from '../components/TimelineBar';
import { useTripStore } from '../store/useTripStore';
import { ASPECT_RATIOS } from '../engine/mapStyles';
import { getBestRecorderFormat, getExportBitrate } from '../engine/reelRecorder';
import { AUDIO_TRACKS } from '../engine/audioSynth';

function ExportPanel() {
  const trip = useTripStore((s) => s.trip);
  const isRecording = useTripStore((s) => s.isRecording);
  const totalDuration = useTripStore((s) => s.totalDuration);
  const customAudioMeta = useTripStore((s) => s.customAudioMeta);
  const updateTripField = useTripStore((s) => s.updateTripField);
  const triggerRecordReel = useTripStore((s) => s.triggerRecordReel);
  const format = getBestRecorderFormat();
  const is720 = trip.exportQuality === '720p';
  const curAspect = ASPECT_RATIOS[trip.aspectRatio] || ASPECT_RATIOS['9:16'];
  const curW = is720 ? curAspect.hdWidth : curAspect.exportWidth;
  const curH = is720 ? curAspect.hdHeight : curAspect.exportHeight;
  const curFps = trip.exportFps || 60;
  const curBitrate = getExportBitrate(curW, curH, curFps);
  const estDurationSec = Math.max(1, (totalDuration || 12) / (trip.speed || 1));
  const estMb = Math.max(1, Math.round(((curBitrate * 0.85 * estDurationSec) / (8 * 1024 * 1024)) * 10) / 10);
  const audioLabel =
    trip.audioTrack === 'custom'
      ? customAudioMeta?.name || 'Custom Song'
      : AUDIO_TRACKS.find((t) => t.id === (trip.audioTrack || 'horizon'))?.name || 'Silent';

  return (
    <div className="h-full overflow-y-auto p-4 space-y-5">
      <div className="space-y-1">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400">
          Reel & Video Studio
        </div>
        <h3 className="font-display font-bold text-base text-white">Export Cinematic Video</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Renders your 3D map, glowing route trails, animated vehicles, HUD, photo Polaroids, and soundtrack natively at Full HD resolution.
        </p>
      </div>

      {/* Aspect Ratio Selector */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">Canvas Aspect Ratio</div>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(ASPECT_RATIOS).map((ar) => {
            const active = trip.aspectRatio === ar.id;
            const w = is720 ? ar.hdWidth : ar.exportWidth;
            const h = is720 ? ar.hdHeight : ar.exportHeight;
            return (
              <button
                key={ar.id}
                type="button"
                disabled={isRecording}
                onClick={() => updateTripField('aspectRatio', ar.id)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/70 text-white shadow-[0_0_20px_rgba(245,158,11,0.12)]'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="font-mono-num font-bold text-sm">{ar.label}</div>
                <div className="text-[11px] text-slate-400">{ar.subtitle}</div>
                <div className="text-[10px] font-mono-num text-slate-500 mt-1">
                  {w}×{h}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Video Resolution Quality Selector */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
          Video Resolution
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: '1080p', label: '1080p Full HD', sub: 'Native crisp master' },
            { id: '720p', label: '720p Fast HD', sub: 'Lighter & faster' },
          ].map((opt) => {
            const active = (trip.exportQuality || '1080p') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isRecording}
                onClick={() => updateTripField('exportQuality', opt.id)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/18 border-emerald-400/70 text-white'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="font-mono-num font-bold text-xs">{opt.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{opt.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Frame Rate Selector */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
          Recording Smoothness
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { fps: 60, label: '60 FPS Ultra', sub: is720 ? 'Silky HD · 3.5 Mbps' : 'Crisp VBR · 5.5 Mbps' },
            { fps: 30, label: '30 FPS Compact', sub: is720 ? 'Smallest · 2.4 Mbps' : 'Balanced · 3.8 Mbps' },
          ].map((opt) => {
            const active = (trip.exportFps || 60) === opt.fps;
            return (
              <button
                key={opt.fps}
                type="button"
                disabled={isRecording}
                onClick={() => updateTripField('exportFps', opt.fps)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/18 border-sky-400/70 text-white'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="font-mono-num font-bold text-xs">{opt.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{opt.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Export Summary Box */}
      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-400">Resolution</span>
          <span className="font-mono-num text-white font-semibold">
            {curW}×{curH} ({is720 ? '720p HD' : '1080p Full HD'})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Format</span>
          <span className="font-mono-num text-emerald-300 font-semibold">{format.label}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Frame Rate</span>
          <span className="font-mono-num text-amber-300 font-semibold">{curFps} FPS Frame-Locked</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Est. File Size</span>
          <span className="font-mono-num text-sky-300 font-semibold">~{estMb} MB (VBR)</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-400 shrink-0">Audio Mix</span>
          <span className="font-mono-num text-slate-200 truncate">{audioLabel}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Trip Recap Outro</span>
          <span className="font-mono-num text-slate-200">{trip.showOutro ? 'Included' : 'Off'}</span>
        </div>
      </div>

      <button
        type="button"
        disabled={isRecording}
        onClick={triggerRecordReel}
        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-display font-bold text-sm shadow-[0_0_32px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        <CircleDot className="w-4 h-4" />
        {isRecording ? 'Recording Full HD...' : 'Record & Export Reel'}
      </button>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Tip: Keep this tab visible while recording so WebGL renders every native Full HD 3D frame smoothly.
      </p>
    </div>
  );
}

export default function StudioPage() {
  const activeTab = useTripStore((s) => s.activeTab);
  const setActiveTab = useTripStore((s) => s.setActiveTab);
  const setIsPlaying = useTripStore((s) => s.setIsPlaying);
  const hydrateAllRoutes = useTripStore((s) => s.hydrateAllRoutes);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      hydrateAllRoutes();
    }
    return () => {
      setIsPlaying(false);
    };
  }, [hydrateAllRoutes, setIsPlaying]);

  const railItems = [
    { id: 'route', label: 'Route', icon: Route },
    { id: 'style', label: 'Style', icon: Palette },
    { id: 'camera', label: 'Director', icon: Video },
    { id: 'export', label: 'Export', icon: Film },
  ];

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Vertical Studio Rail */}
      <aside className="w-16 border-r border-white/[0.08] bg-[#070b14] flex flex-col items-center py-3 gap-2 shrink-0 z-20">
        {railItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && sidebarOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (activeTab === item.id && sidebarOpen) {
                  setSidebarOpen(false);
                } else {
                  setActiveTab(item.id);
                  setSidebarOpen(true);
                }
              }}
              className={`w-12 py-2.5 rounded-xl flex flex-col items-center gap-1 transition cursor-pointer ${
                active
                  ? 'bg-amber-500/18 text-amber-300 ring-1 ring-amber-400/40'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}

        <div className="mt-auto">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="w-10 h-10 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
            title={sidebarOpen ? 'Collapse panel' : 'Expand panel'}
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Collapsible Studio Control Panel */}
      {sidebarOpen && (
        <section className="w-80 lg:w-[340px] border-r border-white/[0.08] bg-[#0a0f1c]/95 backdrop-blur-xl flex flex-col min-h-0 shrink-0 z-10">
          {activeTab === 'route' && <RoutePanel />}
          {activeTab === 'style' && <StyleCameraPanel mode="style" />}
          {activeTab === 'camera' && <StyleCameraPanel mode="camera" />}
          {activeTab === 'export' && <ExportPanel />}
        </section>
      )}

      {/* Main 3D Map Viewport + Bottom Timeline */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        <MapStage />
        <TimelineBar />
      </main>
    </div>
  );
}
