import { Link } from 'react-router-dom';
import { X, Award, ArrowRight, CalendarDays, MapPin, Route } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import { getTransportMeta } from '../engine/transportConfig';
import { formatDistance } from '../engine/stageRenderer';

export default function TripSummaryModal({ open, onClose }) {
  const trip = useTripStore((s) => s.trip);
  if (!open) return null;

  const stops = trip.stops || [];
  const legs = trip.legs || [];
  const unit = trip.unit || 'km';
  const totalKm = legs.reduce((sum, l) => sum + (Number(l.distanceKm) || 0), 0);
  const totalDays = Math.max(1, ...stops.map((s) => s.day || 1));
  const countries = [...new Set(stops.map((s) => s.country || s.countryCode).filter(Boolean))];

  // Distance per transport mode
  const modeMap = {};
  legs.forEach((l) => {
    modeMap[l.mode] = (modeMap[l.mode] || 0) + (Number(l.distanceKm) || 0);
  });
  const modeBreakdown = Object.entries(modeMap).sort((a, b) => b[1] - a[1]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl studio-glass border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-400">
              Trip Summary
            </div>
            <h3 className="font-display font-bold text-xl text-white mt-0.5">{trip.title || 'My Journey'}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* 4 Key Stat Tiles */}
          <div className="grid grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-center">
              <div className="font-mono-num font-bold text-base text-amber-300">{formatDistance(totalKm, unit)}</div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">DISTANCE</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-center">
              <div className="font-mono-num font-bold text-base text-white">{totalDays}</div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">DAYS</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-center">
              <div className="font-mono-num font-bold text-base text-white">{stops.length}</div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">STOPS</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-center">
              <div className="font-mono-num font-bold text-base text-sky-300">{countries.length || 1}</div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">COUNTRIES</div>
            </div>
          </div>

          {/* Transport Breakdown */}
          {modeBreakdown.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Route className="w-3.5 h-3.5 text-amber-400" /> Travel Breakdown
              </div>
              <div className="space-y-2">
                {modeBreakdown.map(([mode, km]) => {
                  const meta = getTransportMeta(mode);
                  const pct = Math.round((km / Math.max(1, totalKm)) * 100);
                  return (
                    <div key={mode} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium">
                          {meta.emoji} {meta.label}
                        </span>
                        <span className="font-mono-num text-slate-300">
                          {formatDistance(km, unit)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: meta.defaultColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Leg-by-Leg Itinerary */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-sky-400" /> Route Segments
            </div>
            <div className="space-y-1.5">
              {legs.map((leg, i) => {
                const from = stops[i];
                const to = stops[i + 1];
                if (!from || !to) return null;
                const meta = getTransportMeta(leg.mode);
                return (
                  <div
                    key={leg.id || i}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-mono-num font-bold shrink-0">
                        D{to.day || from.day || 1}
                      </span>
                      <span className="text-slate-100 font-medium truncate">{from.name}</span>
                      <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className="text-slate-100 font-medium truncate">{to.name}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                      {meta.emoji} {formatDistance(leg.distanceKm || 0, unit)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Countries List */}
          {countries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              {countries.map((c) => (
                <span
                  key={c}
                  className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-slate-200"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
          <Link
            to="/passport"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition"
          >
            <Award className="w-4 h-4" /> View Travel Passport
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
