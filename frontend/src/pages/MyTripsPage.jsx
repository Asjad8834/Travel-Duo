import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderHeart, Plus, Share2, Trash2, Edit3, Loader2, Lock } from 'lucide-react';
import { tripApi } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useTripStore } from '../store/useTripStore';

export default function MyTripsPage() {
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const loadTrip = useTripStore((s) => s.loadTrip);
  const newBlankTrip = useTripStore((s) => s.newBlankTrip);
  const showToast = useTripStore((s) => s.showToast);
  const navigate = useNavigate();

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchMine = () => {
    if (!user) return;
    setLoading(true);
    tripApi
      .mine()
      .then((list) => setTrips(list))
      .catch(() => setTrips([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchMine();
  }, [user]);

  const handleOpen = (t) => {
    loadTrip(t);
    navigate('/');
  };

  const handleCopyShare = async (slug) => {
    const url = `${window.location.origin}/trip/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied!', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title || 'this trip'}" permanently?`)) return;
    try {
      await tripApi.remove(id);
      setTrips((prev) => prev.filter((t) => t._id !== id));
      showToast('Trip removed.', 'info');
    } catch {
      showToast('Failed to delete trip.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl studio-card p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-2xl text-white">Your Cloud Travel Vault</h2>
          <p className="text-sm text-slate-400">
            Sign in to save your animated routes in MongoDB, revisit past journeys, and generate live shareable links.
          </p>
          <button
            type="button"
            onClick={() =>
              openAuthModal({
                mode: 'login',
                reason: 'Sign in to access your cloud-saved journeys.',
              })
            }
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-amber-400 mb-1">
              <FolderHeart className="w-3.5 h-3.5" /> SAVED IN MONGODB
            </div>
            <h1 className="font-display font-bold text-3xl text-white">My Saved Journeys</h1>
          </div>
          <button
            type="button"
            onClick={() => {
              newBlankTrip();
              navigate('/');
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Trip
          </button>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-3xl studio-card p-12 text-center space-y-3">
            <p className="text-slate-300 font-medium">You haven’t saved any trips yet.</p>
            <p className="text-xs text-slate-500">
              Head to Studio, build your route (like Delhi → Chandigarh → Leh), and click Save!
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mt-2 px-5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold cursor-pointer"
            >
              Open Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {trips.map((t) => (
              <div key={t._id} className="rounded-2xl studio-card p-5 flex flex-col gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-lg text-white truncate">{t.title}</h3>
                    <span className="text-xs font-mono-num text-amber-300 shrink-0">
                      {(t.stats?.totalDistanceKm || 0).toLocaleString()} km
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {(t.stops || []).map((s) => s.name).join(' → ')}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] mt-auto">
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {t.stops?.length || 0} stops · {t.theme} · {t.aspectRatio}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpen(t)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold hover:bg-amber-500/30 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    {t.slug && (
                      <button
                        type="button"
                        onClick={() => handleCopyShare(t.slug)}
                        className="p-1.5 rounded-lg bg-white/[0.06] text-emerald-300 hover:bg-white/[0.12] cursor-pointer"
                        title="Copy share link"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(t._id, t.title)}
                      className="p-1.5 rounded-lg bg-white/[0.06] text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      title="Delete trip"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
