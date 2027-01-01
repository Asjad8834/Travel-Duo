import { Globe, Map as MapIcon, Music, Video, Sparkles, Sliders, SunMedium } from 'lucide-react';
import { MAP_THEMES, LIGHTING_MOODS, CAMERA_MODES } from '../engine/mapStyles';
import { AUDIO_TRACKS } from '../engine/audioSynth';
import { useTripStore } from '../store/useTripStore';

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
  const updateTripField = useTripStore((s) => s.updateTripField);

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

      {/* Built-in Royalty-Free Soundtrack */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Music className="w-3.5 h-3.5" /> Soundtrack (Auto-Mixed in Reel)
        </div>
        <div className="space-y-1.5">
          {AUDIO_TRACKS.map((track) => {
            const active = (trip.audioTrack || 'horizon') === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => updateTripField('audioTrack', track.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                    : 'bg-white/[0.03] border-white/[0.06] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold">{track.name}</div>
                  <div className="text-[10px] text-slate-400">{track.desc}</div>
                </div>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    active ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]' : 'bg-white/15'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
