import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Compass, Heart, Eye, Play, Sparkles, ArrowRight, Loader2 } from 'lucide-react';
import { tripApi } from '../services/api';
import { useTripStore } from '../store/useTripStore';
import { useAuthStore } from '../store/useAuthStore';
import { getTransportMeta } from '../engine/transportConfig';

export default function ExplorePage() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const loadTrip = useTripStore((s) => s.loadTrip);
  const showToast = useTripStore((s) => s.showToast);
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  useEffect(() => {
    tripApi
      .explore()
      .then((list) => setTrips(list))
      .catch(() => setTrips([]))
      .finally(() => setLoading(false));
  }, []);

  const handleRemix = (t) => {
    loadTrip({ ...t, _id: null, slug: null });
    showToast(`Loaded "${t.title}" into Studio!`, 'success');
    navigate('/');
  };

  const handleLike = async (tripId) => {
    if (!user) {
      openAuthModal({ mode: 'login', reason: 'Sign in to like community trips.' });
      return;
    }
    try {
      const { likes, liked } = await tripApi.like(tripId);
      setTrips((prev) =>
        prev.map((item) =>
          item._id === tripId
            ? {
                ...item,
                likes,
                likedBy: liked
                  ? [...(item.likedBy || []), user.id]
                  : (item.likedBy || []).filter((id) => String(id) !== String(user.id)),
              }
            : item
        )
      );
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.1),_transparent_50%),#07090f]">
      <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        {/* Hero Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-mono-num">
              <Compass className="w-3.5 h-3.5" /> EXPLORE ICONIC JOURNEYS
            </div>
            <h1 className="font-display font-bold text-3xl md:text-4xl text-white tracking-tight">
              Cinematic Travel Reels Showcase
            </h1>
            <p className="text-sm text-slate-400 max-w-xl">
              Preview ready-made 3D journeys across the Himalayas, Europe, Japan, and the globe — open any route in Studio to customize & export your own Reel in seconds.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-xs shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:brightness-110 transition self-start md:self-auto"
          >
            <Sparkles className="w-4 h-4" /> Create Your Own Reel
          </Link>
        </div>

        {loading ? (
          <div className="py-24 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
            <span className="text-sm">Loading journeys...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {trips.map((trip, i) => {
              const modes = [...new Set((trip.legs || []).map((l) => l.mode))];
              const totalKm =
                trip.stats?.totalDistanceKm ||
                Math.round((trip.legs || []).reduce((s, l) => s + (Number(l.distanceKm) || 0), 0));

              return (
                <div
                  key={trip._id || trip.slug || i}
                  className="group rounded-3xl studio-card overflow-hidden hover:border-amber-400/40 transition duration-300 flex flex-col"
                >
                  {/* Visual Gradient Header */}
                  <div
                    className={`relative p-6 bg-gradient-to-br ${
                      trip.coverGradient || 'from-sky-500/25 via-indigo-500/15 to-amber-500/20'
                    } border-b border-white/[0.06]`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/10 text-[11px] font-mono-num text-amber-300 uppercase">
                        {trip.theme || 'midnight'} · {trip.aspectRatio || '9:16'}
                      </span>
                      <div className="flex items-center gap-3 text-xs text-slate-200/80">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> {trip.views || 0}
                        </span>
                        {trip._id && (
                          <button
                            type="button"
                            onClick={() => handleLike(trip._id)}
                            className={`flex items-center gap-1 transition cursor-pointer ${
                              user && (trip.likedBy || []).some((id) => String(id) === String(user.id))
                                ? 'text-rose-400'
                                : 'hover:text-rose-400'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                user && (trip.likedBy || []).some((id) => String(id) === String(user.id))
                                  ? 'fill-current'
                                  : ''
                              }`}
                            />{' '}
                            {trip.likes || 0}
                          </button>
                        )}
                      </div>
                    </div>

                    <h2 className="font-display font-bold text-2xl text-white">{trip.title}</h2>
                    {trip.subtitle && <p className="text-xs text-slate-300 mt-1">{trip.subtitle}</p>}

                    {/* Route Chain */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {(trip.stops || []).map((st, idx) => (
                        <span key={st.id || idx} className="inline-flex items-center gap-1 text-xs">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/40 border border-white/10 text-slate-100">
                            {st.countryCode && (
                              <span className="text-[9px] font-mono-num font-bold text-amber-300">
                                {st.countryCode.toUpperCase()}
                              </span>
                            )}
                            {st.name}
                          </span>
                          {idx < trip.stops.length - 1 && (
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="p-5 flex items-center justify-between gap-3 mt-auto">
                    <div className="flex items-center gap-3">
                      <div className="text-sm font-mono-num font-bold text-amber-300">
                        {totalKm.toLocaleString()} km
                      </div>
                      <div className="flex items-center gap-1 text-sm">
                        {modes.map((m) => (
                          <span key={m} title={getTransportMeta(m).label}>
                            {getTransportMeta(m).emoji}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {trip.slug && (
                        <Link
                          to={`/trip/${trip.slug}`}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition"
                        >
                          <Play className="w-3.5 h-3.5 fill-current text-amber-400" /> Watch
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemix(trip)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold transition cursor-pointer"
                      >
                        Open in Studio
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
