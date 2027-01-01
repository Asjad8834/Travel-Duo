import { useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  Crosshair,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  X,
  CalendarDays,
  ChevronRight,
  Pencil,
} from 'lucide-react';
import PlaceSearchInput from './PlaceSearchInput';
import { useTripStore } from '../store/useTripStore';
import { TRANSPORT_MODES, ROUTE_COLORS, getTransportMeta } from '../engine/transportConfig';
import { uploadApi } from '../services/api';

function CountryBadge({ code }) {
  if (!code) {
    return (
      <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-white/10 text-[9px] font-mono-num text-slate-300 shrink-0">
        <MapPin className="w-2.5 h-2.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center px-1.5 h-4 rounded bg-sky-500/20 border border-sky-400/30 text-[9px] font-mono-num font-bold text-sky-200 tracking-wider shrink-0">
      {code.toUpperCase()}
    </span>
  );
}

function LegConnector({ leg, legIdx, isOpen, onToggle, onUpdate }) {
  if (!leg) return null;
  const meta = getTransportMeta(leg.mode);

  return (
    <div className="ml-4 pl-4 py-1.5 border-l-2 border-dashed border-white/15">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] transition cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: leg.color, boxShadow: `0 0 8px ${leg.color}` }}
          />
          <span className="text-xs font-medium text-slate-200">
            {meta.emoji} {meta.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono-num text-slate-400">
            {Math.round(leg.distanceKm || 0).toLocaleString()} km
          </span>
          <ChevronRight className={`w-3 h-3 text-slate-500 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
        </div>
      </button>

      {isOpen && (
        <div className="mt-2 p-2.5 rounded-xl bg-black/35 border border-white/[0.08] space-y-2.5">
          <div className="grid grid-cols-4 gap-1.5">
            {TRANSPORT_MODES.map((m) => {
              const active = leg.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate(legIdx, { mode: m.id })}
                  className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="text-sm">{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {ROUTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdate(legIdx, { color: c })}
                  className={`w-4 h-4 rounded-full transition cursor-pointer ${
                    leg.color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <span className="text-[10px] font-mono-num text-slate-400">
              {(leg.durationSec || 4.2).toFixed(1)}s
            </span>
          </div>

          <input
            type="range"
            min="2"
            max="9"
            step="0.5"
            value={leg.durationSec || 4.2}
            onChange={(e) => onUpdate(legIdx, { durationSec: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>
      )}
    </div>
  );
}

function InlineAddComposer({ title, defaultMode = 'car', onAdd, onCancel }) {
  const [mode, setMode] = useState(defaultMode);

  return (
    <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-400/35 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-amber-300">{title}</span>
        <button
          type="button"
          onClick={onCancel}
          className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick transport pills */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {TRANSPORT_MODES.slice(0, 6).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap border transition cursor-pointer ${
              mode === m.id
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
            }`}
          >
            {m.emoji} {m.label}
          </button>
        ))}
      </div>

      <PlaceSearchInput
        placeholder="Search city or destination..."
        onSelect={(place) => {
          onAdd(place, mode);
          onCancel();
        }}
      />
    </div>
  );
}

export default function RoutePanel() {
  const trip = useTripStore((s) => s.trip);
  const isRouting = useTripStore((s) => s.isRouting);
  const clickToAddMode = useTripStore((s) => s.clickToAddMode);
  const setClickToAddMode = useTripStore((s) => s.setClickToAddMode);
  const updateTripField = useTripStore((s) => s.updateTripField);
  const replaceStopPlace = useTripStore((s) => s.replaceStopPlace);
  const addStopToDay = useTripStore((s) => s.addStopToDay);
  const updateStop = useTripStore((s) => s.updateStop);
  const addStopPhoto = useTripStore((s) => s.addStopPhoto);
  const removeStopPhoto = useTripStore((s) => s.removeStopPhoto);
  const removeStop = useTripStore((s) => s.removeStop);
  const removeDay = useTripStore((s) => s.removeDay);
  const reverseRoute = useTripStore((s) => s.reverseRoute);
  const updateLeg = useTripStore((s) => s.updateLeg);
  const showToast = useTripStore((s) => s.showToast);

  const [editingLocationIdx, setEditingLocationIdx] = useState(null);
  const [expandedMediaIdx, setExpandedMediaIdx] = useState(null);
  const [expandedLegIdx, setExpandedLegIdx] = useState(null);
  const [addingToDay, setAddingToDay] = useState(null); // dayNum or 'new-day'
  const [uploadingIdx, setUploadingIdx] = useState(null);

  // Group stops cleanly by Day 1, Day 2, Day 3...
  const dayNumbers = [...new Set((trip.stops || []).map((s) => s.day || 1))].sort((a, b) => a - b);
  const maxDay = dayNumbers.length ? dayNumbers[dayNumbers.length - 1] : 1;

  const dayGroups = dayNumbers.map((dayNum) => {
    const entries = [];
    (trip.stops || []).forEach((stop, globalIdx) => {
      if ((stop.day || 1) === dayNum) {
        entries.push({ stop, globalIdx });
      }
    });
    const firstGlobalIdx = entries[0]?.globalIdx ?? 0;
    const anchorStop = dayNum > 1 && firstGlobalIdx > 0 ? trip.stops[firstGlobalIdx - 1] : null;

    // Sum distance covered during this day
    let dayKm = 0;
    entries.forEach(({ globalIdx }) => {
      if (globalIdx > 0 && trip.legs[globalIdx - 1]) {
        // For Day 1, skip leg before stop 0; for Day 2+, leg into firstGlobalIdx belongs to this day!
        if (dayNum > 1 || globalIdx > firstGlobalIdx) {
          dayKm += Number(trip.legs[globalIdx - 1].distanceKm) || 0;
        }
      }
    });

    return { dayNum, entries, anchorStop, dayKm: Math.round(dayKm) };
  });

  const handlePhotoUpload = async (stopIdx, file) => {
    if (!file) return;
    setUploadingIdx(stopIdx);
    try {
      const { url } = await uploadApi.photo(file);
      addStopPhoto(stopIdx, { url, caption: '' });
      showToast('Memory photo attached! It will pop up during playback.', 'success');
    } catch {
      const localUrl = URL.createObjectURL(file);
      addStopPhoto(stopIdx, { url: localUrl, caption: '' });
      showToast('Photo added locally for this session.', 'info');
    } finally {
      setUploadingIdx(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header & Trip Title */}
      <div className="p-4 border-b border-white/[0.07] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400/90 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3" /> Day-by-Day Itinerary
          </span>
          {isRouting ? (
            <span className="text-[11px] text-sky-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Routing...
            </span>
          ) : (
            <span className="text-[11px] font-mono-num text-slate-400">
              {dayGroups.length} {dayGroups.length === 1 ? 'Day' : 'Days'} · {trip.stops.length} Stops
            </span>
          )}
        </div>

        <input
          type="text"
          value={trip.title}
          onChange={(e) => updateTripField('title', e.target.value)}
          placeholder="Trip Title (e.g. Delhi to Ladakh)"
          className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-display font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setClickToAddMode(!clickToAddMode)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              clickToAddMode
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            {clickToAddMode ? 'Click Map...' : 'Pin on Map'}
          </button>

          <button
            type="button"
            onClick={reverseRoute}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] text-slate-300 border border-white/10 hover:bg-white/[0.08] transition cursor-pointer"
            title="Reverse trip order"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            Reverse
          </button>
        </div>
      </div>

      {/* Scrollable Day-by-Day Cards */}
      <div className="flex-1 overflow-y-auto p-3.5 pb-48 space-y-4">
        {dayGroups.map(({ dayNum, entries, anchorStop, dayKm }) => (
          <div
            key={dayNum}
            className="rounded-2xl bg-white/[0.025] border border-white/[0.08] overflow-visible"
          >
            {/* Day Header */}
            <div className="px-3.5 py-2.5 border-b border-white/[0.07] bg-white/[0.02] rounded-t-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-mono-num font-bold shrink-0">
                  <CalendarDays className="w-3 h-3" /> DAY {dayNum}
                </span>
                <span className="text-[11px] text-slate-400 truncate">
                  {anchorStop ? `${anchorStop.name} → ` : ''}
                  {entries.map((e) => e.stop.name).join(' → ')}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-mono-num text-slate-400">{dayKm.toLocaleString()} km</span>
                {dayGroups.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeDay(dayNum)}
                    className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                    title={`Delete Day ${dayNum}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Day Flow: Start -> Then -> ... -> End */}
            <div className="p-3 space-y-1">
              {/* For Day 2+, show linked Start from previous day's ending location */}
              {anchorStop && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.02] border border-dashed border-white/10">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-mono-num font-bold">
                    START
                  </span>
                  <CountryBadge code={anchorStop.countryCode} />
                  <span className="text-xs font-medium text-slate-300 truncate">{anchorStop.name}</span>
                  <span className="ml-auto text-[10px] text-slate-500">from Day {dayNum - 1}</span>
                </div>
              )}

              {entries.map(({ stop, globalIdx }, localIdx) => {
                const showIncomingLeg = dayNum > 1 ? true : localIdx > 0;
                const incomingLegIdx = globalIdx - 1;
                const isFirstInDay1 = dayNum === 1 && localIdx === 0;
                const isLastInDay = localIdx === entries.length - 1;

                const roleLabel = isFirstInDay1
                  ? 'START'
                  : isLastInDay
                    ? 'END'
                    : 'THEN';
                const roleStyle = isFirstInDay1
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                  : isLastInDay
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-400/30';

                const isChangingLoc = editingLocationIdx === globalIdx;
                const isMediaOpen = expandedMediaIdx === globalIdx;

                return (
                  <div key={stop.id}>
                    {/* Incoming Transport Leg Connector */}
                    {showIncomingLeg && incomingLegIdx >= 0 && (
                      <LegConnector
                        leg={trip.legs[incomingLegIdx]}
                        legIdx={incomingLegIdx}
                        isOpen={expandedLegIdx === incomingLegIdx}
                        onToggle={() =>
                          setExpandedLegIdx(expandedLegIdx === incomingLegIdx ? null : incomingLegIdx)
                        }
                        onUpdate={updateLeg}
                      />
                    )}

                    {/* Stop Card */}
                    <div className="rounded-xl studio-card overflow-visible">
                      <div className="flex items-center gap-2 px-2.5 py-2">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold shrink-0 ${roleStyle}`}
                        >
                          {roleLabel}
                        </span>

                        <button
                          type="button"
                          onClick={() => setEditingLocationIdx(isChangingLoc ? null : globalIdx)}
                          className="flex-1 min-w-0 flex items-center gap-1.5 text-left group cursor-pointer"
                          title="Click to change city/location"
                        >
                          <CountryBadge code={stop.countryCode} />
                          <span className="text-xs font-semibold text-white truncate group-hover:text-amber-300 transition">
                            {stop.name}
                          </span>
                          <Pencil className="w-2.5 h-2.5 text-slate-500 opacity-0 group-hover:opacity-100 transition shrink-0" />
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExpandedMediaIdx(isMediaOpen ? null : globalIdx)}
                            className={`p-1 rounded transition cursor-pointer ${
                              stop.photos?.length || stop.note
                                ? 'text-sky-400 bg-sky-500/15'
                                : 'text-slate-400 hover:text-white hover:bg-white/10'
                            }`}
                            title="Add photo or memory caption"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>

                          {trip.stops.length > 2 && (
                            <button
                              type="button"
                              onClick={() => removeStop(globalIdx)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                              title="Remove stop"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Real Searchable Place Picker (updates real coordinates & recalculates route!) */}
                      {isChangingLoc && (
                        <div className="px-2.5 pb-2.5 pt-1 border-t border-white/[0.06] space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-amber-300 font-medium">
                              Change location (auto-updates map & km):
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingLocationIdx(null)}
                              className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                          <PlaceSearchInput
                            placeholder={`Search new place instead of ${stop.name}...`}
                            onSelect={(place) => {
                              replaceStopPlace(globalIdx, place);
                              setEditingLocationIdx(null);
                            }}
                          />
                        </div>
                      )}

                      {/* Optional Note & Memory Photo Drawer */}
                      {isMediaOpen && (
                        <div className="px-2.5 pb-2.5 pt-2 border-t border-white/[0.06] bg-black/25 space-y-2 rounded-b-xl">
                          <input
                            type="text"
                            value={stop.note || ''}
                            onChange={(e) => updateStop(globalIdx, { note: e.target.value })}
                            placeholder="Memory caption (pops up in Reel on arrival!)"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                          />
                          <div className="flex items-center flex-wrap gap-2">
                            {(stop.photos || []).map((photo, pIdx) => (
                              <div
                                key={pIdx}
                                className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/15 group"
                              >
                                <img src={photo.url} alt="" className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() => removeStopPhoto(globalIdx, pIdx)}
                                  className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/75 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-dashed border-white/20 text-[11px] text-slate-300 cursor-pointer transition">
                              {uploadingIdx === globalIdx ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                              ) : (
                                <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                              )}
                              Upload Photo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(globalIdx, e.target.files?.[0])}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Add another location inside THIS Day */}
              <div className="pt-2">
                {addingToDay === dayNum ? (
                  <InlineAddComposer
                    title={`Add another stop in Day ${dayNum}`}
                    defaultMode="car"
                    onAdd={(place, mode) => addStopToDay(dayNum, place, mode)}
                    onCancel={() => setAddingToDay(null)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingToDay(dayNum)}
                    className="w-full py-1.5 rounded-lg border border-dashed border-white/12 hover:border-amber-400/45 hover:bg-amber-500/[0.06] text-[11px] font-medium text-slate-400 hover:text-amber-200 flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add another stop in Day {dayNum}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Add Next Day CTA */}
        {addingToDay === 'new-day' ? (
          <InlineAddComposer
            title={`Day ${maxDay + 1} — Where did you travel next?`}
            defaultMode="flight"
            onAdd={(place, mode) => addStopToDay(maxDay + 1, place, mode)}
            onCancel={() => setAddingToDay(null)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAddingToDay('new-day')}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-sky-500/15 hover:from-amber-500/25 hover:to-sky-500/25 border border-amber-400/35 text-xs font-display font-bold text-amber-200 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <CalendarDays className="w-4 h-4 text-amber-400" />+ Add Day {maxDay + 1}
          </button>
        )}
      </div>
    </div>
  );
}
