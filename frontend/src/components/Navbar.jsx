import { Link, useLocation } from 'react-router-dom';
import {
  Compass,
  Clapperboard,
  FolderHeart,
  Award,
  Save,
  Share2,
  CircleDot,
  LogOut,
  User,
  Plus,
  Loader2,
} from 'lucide-react';
import { ASPECT_RATIOS } from '../engine/mapStyles';
import { useTripStore } from '../store/useTripStore';
import { useAuthStore } from '../store/useAuthStore';

export default function Navbar() {
  const { pathname } = useLocation();
  const isStudio = pathname === '/';

  const trip = useTripStore((s) => s.trip);
  const saving = useTripStore((s) => s.saving);
  const isRecording = useTripStore((s) => s.isRecording);
  const updateTripField = useTripStore((s) => s.updateTripField);
  const newBlankTrip = useTripStore((s) => s.newBlankTrip);
  const saveTripToCloud = useTripStore((s) => s.saveTripToCloud);
  const triggerRecordReel = useTripStore((s) => s.triggerRecordReel);
  const showToast = useTripStore((s) => s.showToast);

  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const logout = useAuthStore((s) => s.logout);

  const handleSave = async () => {
    if (!user) {
      openAuthModal({
        mode: 'register',
        reason: 'Create a free account (or sign in) to save your journeys to the cloud.',
      });
      return;
    }
    await saveTripToCloud();
  };

  const handleShare = async () => {
    if (!user) {
      openAuthModal({
        mode: 'register',
        reason: 'Create a free account (or sign in) to save & generate a shareable 3D trip link.',
      });
      return;
    }
    // Always sync latest edits before copying the shareable link!
    const saved = await saveTripToCloud();
    const slug = saved?.slug || trip.slug;
    if (slug) {
      const shareUrl = `${window.location.origin}/trip/${slug}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Saved & copied shareable 3D trip link!', 'success');
      } catch {
        showToast(shareUrl, 'info');
      }
    }
  };

  const navLinks = [
    { to: '/', label: 'Studio', icon: Clapperboard },
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/trips', label: 'My Trips', icon: FolderHeart },
    { to: '/passport', label: 'Passport', icon: Award },
  ];

  return (
    <header className="h-14 px-3.5 border-b border-white/[0.08] bg-[#080c16]/95 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Brand + Primary Navigation */}
      <div className="flex items-center gap-4 min-w-0">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.35)] group-hover:scale-105 transition">
            <span className="text-slate-950 font-display font-bold text-sm">TD</span>
          </div>
          <div className="leading-none hidden sm:block">
            <div className="font-display font-bold text-sm tracking-tight text-white">Travel-Duo</div>
            <div className="text-[10px] text-amber-400/90 font-mono-num">3D REEL STUDIO</div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-xl bg-white/[0.03] border border-white/[0.06] p-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-white/12 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : ''}`} />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Center (Studio only): Aspect Ratio Switcher */}
      {isStudio && (
        <div className="hidden xl:flex items-center gap-1 rounded-xl bg-white/[0.03] border border-white/[0.07] p-1">
          {Object.values(ASPECT_RATIOS).map((ar) => {
            const active = trip.aspectRatio === ar.id;
            return (
              <button
                key={ar.id}
                type="button"
                disabled={isRecording}
                onClick={() => updateTripField('aspectRatio', ar.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
                title={ar.subtitle}
              >
                {ar.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Right: Studio Actions & Auth */}
      <div className="flex items-center gap-2 shrink-0">
        {isStudio && (
          <>
            <button
              type="button"
              onClick={newBlankTrip}
              disabled={isRecording}
              className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-slate-300 transition cursor-pointer"
              title="Start a fresh trip"
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || isRecording}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" /> : <Save className="w-3.5 h-3.5 text-sky-400" />}
              <span className="hidden sm:inline">Save</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={isRecording}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-400" />
              Share
            </button>

            <button
              type="button"
              onClick={triggerRecordReel}
              disabled={isRecording}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 text-xs font-bold shadow-[0_0_24px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-95 transition disabled:opacity-50 cursor-pointer"
            >
              <CircleDot className="w-3.5 h-3.5" />
              <span>{isRecording ? 'Recording...' : 'Export Reel'}</span>
            </button>
          </>
        )}

        {/* User Account Menu */}
        {user ? (
          <div className="flex items-center gap-1.5 pl-1 border-l border-white/10">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
              style={{ backgroundColor: user.avatarColor || '#f59e0b' }}
              title={user.name}
            >
              {user.name?.charAt(0).toUpperCase()}
            </div>
            <button
              type="button"
              onClick={logout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/[0.06] transition cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal({ mode: 'login' })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-amber-400" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}
