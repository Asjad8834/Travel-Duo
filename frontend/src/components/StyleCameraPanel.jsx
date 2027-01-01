import { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Map as MapIcon,
  Music,
  Video,
  Sparkles,
  Sliders,
  SunMedium,
  Info,
  RotateCcw,
  Play,
  Square,
  Upload,
  Trash2,
  Volume2,
  Loader2,
} from 'lucide-react';
import { MAP_THEMES, LIGHTING_MOODS, CAMERA_MODES } from '../engine/mapStyles';
import { AUDIO_TRACKS, travelAudio } from '../engine/audioSynth';
import { useTripStore } from '../store/useTripStore';

function formatAudioSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] transition cursor-pointer text-left"
    >
      <div>
        <div className="text-xs font-semibold text-slate-100">{label}</div>
        {hint && <div className="text-[11px] text-slate-400">{hint}</div>}
      </div>
      <div
        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-amber-500' : 'bg-slate-700'
        }`}
      >
        <div
          className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );
}

export default function StyleCameraPanel({ mode = 'style' }) {
  const trip = useTripStore((s) => s.trip);
  const isPlaying = useTripStore((s) => s.isPlaying);
  const isRecording = useTripStore((s) => s.isRecording);
  const customAudioMeta = useTripStore((s) => s.customAudioMeta);
  const updateTripField = useTripStore((s) => s.updateTripField);
  const setCustomAudioMeta = useTripStore((s) => s.setCustomAudioMeta);
  const showToast = useTripStore((s) => s.showToast);

  const [previewTrackId, setPreviewTrackId] = useState(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const audioInputRef = useRef(null);

  // Stop audition preview automatically if map starts playing/recording or panel unmounts
  useEffect(() => {
    if ((isPlaying || isRecording) && previewTrackId) {
      setPreviewTrackId(null);
    }
  }, [isPlaying, isRecording, previewTrackId]);

  useEffect(() => {
    return () => {
      if (!useTripStore.getState().isPlaying && !useTripStore.getState().isRecording) {
        travelAudio.stop();
      }
    };
  }, []);

  const togglePreviewTrack = (trackId) => {
    if (isPlaying || isRecording) return;
    if (previewTrackId === trackId) {
      travelAudio.stop();
      setPreviewTrackId(null);
      return;
    }
    travelAudio.setVolume(trip.audioVolume ?? 0.8);
    travelAudio.setCustomOffset(trip.customAudioStart || 0);
    travelAudio.start(trackId);
    setPreviewTrackId(trackId);
  };

  const handleUploadAudio = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      showToast('Please choose an audio file under 25 MB.', 'error');
      return;
    }
    setLoadingAudio(true);
    try {
      const meta = await travelAudio.loadCustomFile(file);
      setCustomAudioMeta(meta);
      updateTripField('customAudioStart', 0);
      updateTripField('audioTrack', 'custom');
      showToast(`Loaded "${meta.name}" — will auto-mix into your Reel!`, 'success');
    } catch {
      showToast('Could not decode that audio file. Try MP3, WAV, or M4A.', 'error');
    } finally {
      setLoadingAudio(false);
    }
  };

  const handleRemoveCustomAudio = () => {
    if (previewTrackId === 'custom') {
      travelAudio.stop();
      setPreviewTrackId(null);
    }
    travelAudio.clearCustomTrack();
    setCustomAudioMeta(null);
    if (trip.audioTrack === 'custom') {
      updateTripField('audioTrack', 'horizon');
    }
  };

  if (mode === 'style') {
    return (
      <div className="h-full overflow-y-auto p-4 space-y-5">
        {/* Map Themes */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3" /> Cinematic Map Themes (All Free)
          </div>
          <div className="space-y-2">
            {Object.values(MAP_THEMES).map((theme) => {
              const active = trip.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => updateTripField('theme', theme.id)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/12 border-amber-400/70 shadow-[0_0_24px_rgba(245,158,11,0.14)]'
                      : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-lg shrink-0 ring-1 ring-white/20"
                    style={{ background: theme.swatch }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-display font-semibold text-white flex items-center gap-1.5">
                      {theme.name}
                      {theme.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono-num ${
                            theme.isVector
                              ? 'bg-sky-500/20 text-sky-300'
                              : theme.hasTerrain
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {theme.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{theme.tagline}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Projection Switch */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">Map Projection</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateTripField('projection', 'globe')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                trip.projection === 'globe'
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="w-4 h-4" /> 3D Globe
            </button>
            <button
              type="button"
              onClick={() => updateTripField('projection', 'mercator')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                trip.projection === 'mercator'
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
              }`}
            >
              <MapIcon className="w-4 h-4" /> Flat Map
            </button>
          </div>
        </div>

        {/* Lighting Mood */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <SunMedium className="w-3.5 h-3.5 text-amber-400" /> 3D Atmosphere Lighting
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {LIGHTING_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => updateTripField('lightingMood', m.id)}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                  (trip.lightingMood || 'golden') === m.id
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                }`}
              >
                {m.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Cinema Map Enhancements */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
            3D Cinema Map FX
          </div>
          <ToggleRow
            label="3D City Buildings"
            hint="Extruded skyscrapers on Vector themes"
            checked={trip.show3dBuildings !== false}
            onChange={(v) => updateTripField('show3dBuildings', v)}
          />
          <ToggleRow
            label="Country Spotlight Glow"
            hint="Illuminates each country as you arrive"
            checked={trip.showCountrySpotlight !== false}
            onChange={(v) => updateTripField('showCountrySpotlight', v)}
          />
          <ToggleRow
            label="3D Elevated Sky Flight Arcs"
            hint="Flights lift off Earth with ground shadow ribbon"
            checked={trip.showSkyArcs !== false}
            onChange={(v) => updateTripField('showSkyArcs', v)}
          />
          <ToggleRow
            label="High-Altitude Aerial Clouds"
            hint="Subtle drifting clouds beneath flights"
            checked={trip.showClouds !== false}
            onChange={(v) => updateTripField('showClouds', v)}
          />
        </div>

        {/* Trail Visual Style */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">Route Trail Glow</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'neon', label: 'Neon Glow' },
              { id: 'solid', label: 'Crisp Solid' },
              { id: 'dashed', label: 'Dashed' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => updateTripField('trailStyle', st.id)}
                className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  trip.trailStyle === st.id
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Camera, HUD & Soundtrack Tab
  return (
    <div className="h-full overflow-y-auto p-4 space-y-5">
      {/* Camera Director */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <Video className="w-3.5 h-3.5" /> Camera Director
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CAMERA_MODES.map((cam) => {
            const active = trip.cameraMode === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => updateTripField('cameraMode', cam.id)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/70 text-white'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="text-xs font-display font-semibold">{cam.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{cam.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera Zoom Level Card */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.09] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h4 className="font-display font-bold text-sm text-white">Camera Zoom</h4>
          {(Number(trip.zoomOffset) || 0) !== 0 && (
            <button
              type="button"
              onClick={() => updateTripField('zoomOffset', 0)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-mono-num text-slate-300 transition cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Auto
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-slate-400">
              Zoom Level
            </span>
            <span className="text-xs font-mono-num font-bold text-cyan-300">
              {(Number(trip.zoomOffset) || 0) === 0
                ? 'Auto'
                : `${(Number(trip.zoomOffset) || 0) > 0 ? '+' : ''}${(Number(trip.zoomOffset) || 0).toFixed(2)}x`}
            </span>
          </div>

          <input
            type="range"
            min={-3}
            max={3}
            step={0.25}
            value={Number(trip.zoomOffset) || 0}
            onChange={(e) => updateTripField('zoomOffset', parseFloat(e.target.value))}
            className="director-slider"
            aria-label="Zoom Level"
          />

          <div className="flex justify-between text-[10px] font-mono-num text-slate-500 pt-0.5">
            <span>Wider</span>
            <span>Auto</span>
            <span>Closer</span>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] px-3 py-2.5 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Pulls the camera wider or closer during playback and recording. Leave at Auto for smart distance-based framing.
          </p>
        </div>

        {/* Opt-in Dynamic Leg Zoom Toggle */}
        <button
          type="button"
          onClick={() => updateTripField('dynamicZoom', !trip.dynamicZoom)}
          className="w-full flex items-center justify-between gap-3 pt-1 text-left cursor-pointer group"
        >
          <div>
            <div className="text-xs font-semibold text-white group-hover:text-indigo-200 transition">
              Dynamic Leg Zoom
            </div>
            <div className="text-[10.5px] text-slate-400 leading-snug mt-0.5">
              Zoom in at start → pull out mid-trip → zoom in at arrival for each leg
            </div>
          </div>
          <div
            className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 ${
              trip.dynamicZoom ? 'bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.5)]' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                trip.dynamicZoom ? 'translate-x-[18px]' : 'translate-x-0'
              }`}
            />
          </div>
        </button>
      </div>

      {/* Overlays & Reel Polish */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Sliders className="w-3 h-3" /> Reel Overlays & HUD
        </div>
        <ToggleRow
          label="Telemetry HUD Banner"
          hint="Live trip title, active leg, odometer & flags"
          checked={trip.showHud !== false}
          onChange={(v) => updateTripField('showHud', v)}
        />
        <ToggleRow
          label="Floating Distance Pill"
          hint="Real-time km/mi counter gliding next to vehicle"
          checked={trip.showDistancePill !== false}
          onChange={(v) => updateTripField('showDistancePill', v)}
        />
        <ToggleRow
          label="Memory Polaroid Cards"
          hint="Pop up stop photos & notes on arrival"
          checked={trip.showPhotos !== false}
          onChange={(v) => updateTripField('showPhotos', v)}
        />
        <ToggleRow
          label="Trip Recap Outro Card (in Video)"
          hint="Optional stats card overlay at the end of exported Reels"
          checked={Boolean(trip.showOutro)}
          onChange={(v) => updateTripField('showOutro', v)}
        />
        <ToggleRow
          label="Reels / TikTok Safe-Zone Guide"
          hint="Preview-only overlay (hidden in exported video)"
          checked={Boolean(trip.showSafeZones)}
          onChange={(v) => updateTripField('showSafeZones', v)}
        />

        {/* Unit Toggle */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {['km', 'mi'].map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => updateTripField('unit', u)}
              className={`py-2 rounded-xl text-xs font-mono-num font-semibold border transition cursor-pointer ${
                trip.unit === u
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
              }`}
            >
              {u === 'km' ? 'Kilometers (km)' : 'Miles (mi)'}
            </button>
          ))}
        </div>
      </div>

      {/* Studio Soundtrack & Custom Song Mixer */}
      <div className="space-y-3">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <Music className="w-3.5 h-3.5" /> Soundtrack Studio (Auto-Mixed in Reel)
        </div>

        {/* Custom Song Uploader (MP3 / WAV / M4A) */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.09] p-3.5 space-y-3">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            onChange={handleUploadAudio}
            className="hidden"
          />

          {customAudioMeta ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => updateTripField('audioTrack', 'custom')}
                  className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      trip.audioTrack === 'custom'
                        ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                        : 'bg-white/20'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{customAudioMeta.name}</div>
                    <div className="text-[10px] font-mono-num text-emerald-300">
                      Custom Song · {formatAudioSec(customAudioMeta.duration)}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      updateTripField('audioTrack', 'custom');
                      togglePreviewTrack('custom');
                    }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
                      previewTrackId === 'custom'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/[0.07] hover:bg-white/[0.14] text-slate-200'
                    }`}
                    title={previewTrackId === 'custom' ? 'Stop preview' : 'Preview song'}
                  >
                    {previewTrackId === 'custom' ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="w-7 h-7 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-slate-300 flex items-center justify-center transition cursor-pointer"
                    title="Replace song"
                  >
                    <Upload className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCustomAudio}
                    className="w-7 h-7 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center transition cursor-pointer"
                    title="Remove custom song"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Start-Time Trimmer for Custom Song (drop right into the beat/chorus!) */}
              {customAudioMeta.duration > 3 && (
                <div className="space-y-1.5 pt-1 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                      Start From (Drop / Chorus)
                    </span>
                    <span className="text-[11px] font-mono-num font-bold text-cyan-300">
                      {formatAudioSec(trip.customAudioStart || 0)} / {formatAudioSec(customAudioMeta.duration)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, Math.floor(customAudioMeta.duration - 2))}
                    step={1}
                    value={Math.min(Math.floor(customAudioMeta.duration - 2), Number(trip.customAudioStart) || 0)}
                    onChange={(e) => {
                      const sec = Number(e.target.value);
                      updateTripField('customAudioStart', sec);
                      travelAudio.setCustomOffset(sec);
                      if (previewTrackId === 'custom') {
                        travelAudio.start('custom');
                      }
                    }}
                    className="director-slider"
                    aria-label="Song start offset"
                  />
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={loadingAudio}
              onClick={() => audioInputRef.current?.click()}
              className="w-full py-2.5 px-3 rounded-xl border border-dashed border-amber-400/35 bg-amber-500/[0.06] hover:bg-amber-500/[0.12] text-left transition flex items-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                {loadingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-100">
                  {loadingAudio ? 'Decoding Audio...' : 'Upload Your Own Song'}
                </div>
                <div className="text-[10px] text-slate-400">
                  MP3, WAV or M4A · Pick start time · Auto-mixed into MP4
                </div>
              </div>
            </button>
          )}

          {/* Music Volume Slider */}
          {(trip.audioTrack || 'horizon') !== 'none' && (
            <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Volume2 className="w-3 h-3 text-cyan-400" /> Music Volume
                </span>
                <span className="text-[11px] font-mono-num font-bold text-cyan-300">
                  {Math.round((trip.audioVolume ?? 0.8) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={trip.audioVolume ?? 0.8}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  updateTripField('audioVolume', v);
                  travelAudio.setVolume(v);
                }}
                className="director-slider"
                aria-label="Music volume"
              />
            </div>
          )}
        </div>

        {/* 6 Built-in Studio Tracks + Silent */}
        <div className="space-y-1.5">
          {AUDIO_TRACKS.map((track) => {
            const active = (trip.audioTrack || 'horizon') === track.id;
            const isPreviewing = previewTrackId === track.id;
            return (
              <div
                key={track.id}
                onClick={() => updateTripField('audioTrack', track.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    updateTripField('audioTrack', track.id);
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/70 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.1)]'
                    : 'bg-white/[0.03] border-white/[0.06] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                    <span>{track.name}</span>
                    {track.bpm && (
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[9px] font-mono-num text-cyan-300">
                        {track.genre} · {track.bpm}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{track.desc}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {track.id !== 'none' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTripField('audioTrack', track.id);
                        togglePreviewTrack(track.id);
                      }}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
                        isPreviewing
                          ? 'bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.6)]'
                          : 'bg-white/[0.07] hover:bg-white/[0.15] text-slate-200'
                      }`}
                      title={isPreviewing ? 'Stop preview' : `Preview ${track.name}`}
                    >
                      {isPreviewing ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      )}
                    </button>
                  )}
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      active ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]' : 'bg-white/15'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
