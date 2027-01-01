import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, Sparkles, ArrowLeft } from 'lucide-react';
import { tripApi } from '../services/api';
import { useTripStore } from '../store/useTripStore';
import MapStage from '../components/MapStage';
import TimelineBar from '../components/TimelineBar';

export default function SharedTripPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const loadTrip = useTripStore((s) => s.loadTrip);
  const setIsPlaying = useTripStore((s) => s.setIsPlaying);
  const trip = useTripStore((s) => s.trip);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    let playTimer = null;
    setLoading(true);
    setNotFound(false);
    tripApi
      .bySlug(slug)
      .then((t) => {
        if (!active) return;
        loadTrip(t);
        playTimer = setTimeout(() => {
          if (active) setIsPlaying(true);
        }, 700);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (playTimer) clearTimeout(playTimer);
      setIsPlaying(false);
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
        <span className="text-sm">Loading 3D Journey...</span>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <h2 className="font-display font-bold text-2xl text-white">Journey not found</h2>
        <p className="text-sm text-slate-400">This shared travel reel link may have been removed.</p>
        <button
          type="button"
          onClick={() => navigate('/explore')}
          className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Browse Explore Gallery
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-5 py-2.5 border-b border-white/[0.08] bg-[#090d18] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm text-white truncate">{trip.title}</h1>
            <p className="text-[11px] text-slate-400 truncate">
              by {trip.ownerName || 'Travel-Duo Explorer'} · {trip.stops?.length || 0} stops
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsPlaying(false);
            loadTrip({ ...trip, _id: null, slug: null });
            navigate('/');
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" /> Remix in Studio
        </button>
      </div>

      <MapStage readOnly />
      <TimelineBar readOnly />
    </div>
  );
}
