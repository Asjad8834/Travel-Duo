import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Globe,
  Download,
  Loader2,
  BookOpen,
  Stamp,
  Plane,
  Car,
  Ship,
  TrainFront,
  Bike,
  Bus,
  Footprints,
  Pencil,
  Upload,
  Sparkles,
  Cloud,
} from 'lucide-react';
import { tripApi } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useTripStore } from '../store/useTripStore';
import {
  PASSPORT_COVERS,
  buildPassportFromTrip,
  enrichServerPassport,
  exportPassportPng,
  getExplorerRank,
  getStampImageForCity,
} from '../engine/passportHelper';
import { getTransportMeta } from '../engine/transportConfig';

function ModeInkIcon({ mode, className = 'w-5 h-5' }) {
  switch (mode) {
    case 'flight':
      return <Plane className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'ship':
      return <Ship className={className} />;
    case 'train':
      return <TrainFront className={className} />;
    case 'bike':
    case 'motorcycle':
      return <Bike className={className} />;
    case 'bus':
      return <Bus className={className} />;
    default:
      return <Footprints className={className} />;
  }
}

function GoldGlobeEmblem() {
  return (
    <svg viewBox="0 0 240 200" className="w-44 h-36 sm:w-52 sm:h-44 mx-auto drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)]">
      <defs>
        <linearGradient id="goldFoil" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbe7ad" />
          <stop offset="50%" stopColor="#e5be69" />
          <stop offset="100%" stopColor="#b8842d" />
        </linearGradient>
      </defs>

      {/* Outer Globe Circle */}
      <circle cx="120" cy="100" r="64" fill="none" stroke="url(#goldFoil)" strokeWidth="2.8" />
      <circle cx="120" cy="100" r="60" fill="url(#goldFoil)" fillOpacity="0.08" />

      {/* Stylized continents silhouette */}
      <path
        d="M84 74 C92 64, 108 62, 118 68 C124 72, 120 82, 113 86 C106 90, 105 99, 110 108 C115 117, 104 132, 95 130 C86 128, 86 112, 82 103 C77 94, 78 82, 84 74 Z"
        fill="url(#goldFoil)"
        fillOpacity="0.72"
      />
      <path
        d="M128 62 C143 60, 162 70, 169 86 C173 96, 165 108, 155 112 C147 115, 149 128, 140 134 C132 138, 126 125, 129 114 C131 104, 122 96, 124 85 C125 76, 122 64, 128 62 Z"
        fill="url(#goldFoil)"
        fillOpacity="0.72"
      />
      <path
        d="M148 126 C158 123, 167 130, 165 138 C163 145, 150 146, 145 139 C142 134, 143 128, 148 126 Z"
        fill="url(#goldFoil)"
        fillOpacity="0.68"
      />

      {/* Latitude / Longitude lines */}
      <ellipse cx="120" cy="100" rx="34" ry="64" fill="none" stroke="url(#goldFoil)" strokeWidth="1.2" opacity="0.55" />
      <ellipse cx="120" cy="100" rx="64" ry="22" fill="none" stroke="url(#goldFoil)" strokeWidth="1.2" opacity="0.5" />
      <line x1="56" y1="100" x2="184" y2="100" stroke="url(#goldFoil)" strokeWidth="1.1" opacity="0.45" />

      {/* Sweeping Flight Orbit Ring */}
      <path
        d="M36 112 C54 148, 164 134, 206 78"
        fill="none"
        stroke="url(#goldFoil)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M42 98 C24 102, 28 110, 38 114"
        fill="none"
        stroke="url(#goldFoil)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.75"
      />

      {/* Gold Jet Plane at tip of orbit */}
      <g transform="translate(208 75) rotate(-32) scale(0.9)">
        <path
          d="M14 0 L2 3.5 L-5 13 L-8.5 12 L-4 3 L-12 2.5 L-15 6.5 L-17.5 6 L-15.5 0 L-17.5 -6 L-15 -6.5 L-12 -2.5 L-4 -3 L-8.5 -12 L-5 -13 L2 -3.5 Z"
          fill="url(#goldFoil)"
        />
      </g>
    </svg>
  );
}

const VISA_INKS = [
  { border: '#991b1b', text: '#991b1b', bg: 'rgba(153, 27, 27, 0.06)', shape: 'rounded-full' },
  { border: '#1e3a8a', text: '#1e3a8a', bg: 'rgba(30, 58, 138, 0.06)', shape: 'rounded-xl' },
  { border: '#065f46', text: '#065f46', bg: 'rgba(6, 95, 70, 0.06)', shape: 'rounded-2xl' },
  { border: '#7c2d12', text: '#7c2d12', bg: 'rgba(124, 45, 18, 0.06)', shape: 'rounded-full' },
];

export default function PassportPage() {
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const studioTrip = useTripStore((s) => s.trip);
  const showToast = useTripStore((s) => s.showToast);

  const [serverPassport, setServerPassport] = useState(null);
  const [sourceMode, setSourceMode] = useState('studio'); // 'cloud' | 'studio'
  const [coverId, setCoverId] = useState('navy');
  const [activePage, setActivePage] = useState(1); // 1: Postage Stamps, 2: Visa Ink Stamps
  const [customName, setCustomName] = useState(() => localStorage.getItem('td_passport_name') || '');
  const [editingName, setEditingName] = useState(false);
  const [customStampPhotos, setCustomStampPhotos] = useState({});
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!user) {
      setServerPassport(null);
      setSourceMode('studio');
      return;
    }
    tripApi
      .passport()
      .then((p) => {
        const enriched = enrichServerPassport(p);
        setServerPassport(enriched);
        if (enriched && enriched.tripsCount > 0) {
          setSourceMode('cloud');
        }
      })
      .catch(() => setServerPassport(null));
  }, [user]);

  const studioPassport = useMemo(() => buildPassportFromTrip(studioTrip), [studioTrip]);
  const passport =
    sourceMode === 'cloud' && serverPassport && serverPassport.tripsCount > 0
      ? serverPassport
      : studioPassport;

  const travelerName = customName || user?.name || 'Global Explorer';
  const cover = PASSPORT_COVERS[coverId] || PASSPORT_COVERS.navy;
  const rank = getExplorerRank(passport?.totalDistanceKm || 0);

  // Build up to 6 rich destination stamps for Page 1
  const destinationStamps = useMemo(() => {
    const cities = passport?.cities || [];
    const list = cities.slice(0, 6).map((c, idx) => ({
      id: `${c.name}-${idx}`,
      label: c.name,
      sub: c.countryCode || c.country || '',
      date: c.date || '',
      imageUrl: customStampPhotos[c.name] || getStampImageForCity(c, idx),
      tilt: idx % 3 === 0 ? -1.4 : idx % 3 === 1 ? 0.9 : -0.8,
    }));
    // If fewer than 6 stops, add top transport modes as scenic travel stamps just like the reference!
    const modes = Object.keys(passport?.modeDistances || {});
    for (const m of modes) {
      if (list.length >= 6) break;
      const meta = getTransportMeta(m);
      list.push({
        id: `mode-${m}`,
        label: meta.label,
        sub: `${Math.round(passport.modeDistances[m]).toLocaleString()} km`,
        date: 'MODE',
        imageUrl:
          customStampPhotos[meta.label] ||
          (m === 'ship'
            ? 'https://images.unsplash.com/photo-1548574505-5e239809ee19?auto=format&fit=crop&w=420&q=80'
            : m === 'car'
              ? 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=420&q=80'
              : m === 'train'
                ? 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=420&q=80'
                : 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=420&q=80'),
        tilt: list.length % 2 === 0 ? 1.2 : -1.1,
      });
    }
    return list;
  }, [passport, customStampPhotos]);

  const topModes = useMemo(() => {
    const entries = Object.entries(passport?.modeDistances || {}).sort((a, b) => b[1] - a[1]);
    return entries.slice(0, 3);
  }, [passport]);

  const totalKm = Math.max(1, passport?.totalDistanceKm || 0);

  const handleSaveName = (val) => {
    setCustomName(val);
    localStorage.setItem('td_passport_name', val);
  };

  const handleStampPhotoPick = (label, file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCustomStampPhotos((prev) => ({ ...prev, [label]: url }));
    showToast(`Updated stamp photo for ${label}!`, 'success');
  };

  const handleDownloadPng = async () => {
    if (!user) {
      openAuthModal({
        mode: 'register',
        reason: 'Create a free account (or sign in) to download your Travel Passport PNG.',
      });
      return;
    }
    setExporting(true);
    try {
      await exportPassportPng({
        travelerName,
        coverId,
        passport,
        stamps: destinationStamps,
      });
      showToast('High-res Travel Passport PNG downloaded!', 'success');
    } catch {
      showToast('Could not generate passport image.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto relative bg-[#070c17]">
      {/* Vintage Dark Cartographic Desk Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 18%, rgba(232,196,116,0.16), transparent 40%), radial-gradient(circle at 82% 80%, rgba(56,189,248,0.12), transparent 45%), radial-gradient(rgba(232,196,116,0.12) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 28px 28px',
        }}
      />

      {/* Subtle Corner Vintage Postmark Decorations on Desk */}
      <div className="pointer-events-none fixed top-20 right-10 w-36 h-36 rounded-full border-2 border-dashed border-amber-300/15 flex flex-col items-center justify-center rotate-12 opacity-60 hidden xl:flex">
        <span className="text-[10px] font-mono-num tracking-widest text-amber-200/40">TRAVEL-DUO</span>
        <Plane className="w-6 h-6 text-amber-200/35 my-1" />
        <span className="text-[9px] font-mono-num tracking-widest text-amber-200/35">PASSPORT STAMP</span>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* Top Studio Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl studio-glass">
          {/* Source Toggle + Cover Swatches */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl bg-white/[0.04] border border-white/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSourceMode('studio')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  sourceMode === 'studio'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Current Studio Trip
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    openAuthModal();
                    return;
                  }
                  setSourceMode('cloud');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  sourceMode === 'cloud'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" /> All Saved Trips
              </button>
            </div>

            {/* Cover Leather Color Swatches */}
            <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
              <span className="text-[11px] text-slate-400 hidden sm:inline mr-1">Cover:</span>
              {Object.values(PASSPORT_COVERS).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCoverId(c.id)}
                  title={c.name}
                  className={`w-6 h-6 rounded-full border transition cursor-pointer ${
                    coverId === c.id
                      ? 'ring-2 ring-amber-300 scale-110 border-white'
                      : 'border-white/25 opacity-75 hover:opacity-100'
                  }`}
                  style={{ background: `linear-gradient(135deg, ${c.bgFrom}, ${c.bgTo})` }}
                />
              ))}
            </div>
          </div>

          {/* Right: Page Switcher + Download PNG */}
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl bg-white/[0.04] border border-white/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActivePage(1)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  activePage === 1 ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" /> Stamps
              </button>
              <button
                type="button"
                onClick={() => setActivePage(2)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  activePage === 2 ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Stamp className="w-3.5 h-3.5 text-rose-400" /> Visas
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exporting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 font-bold text-xs shadow-[0_0_24px_rgba(245,158,11,0.35)] hover:brightness-110 transition cursor-pointer disabled:opacity-60"
            >
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {user ? 'Download PNG' : 'Sign Up to Export PNG'}
            </button>
          </div>
        </div>

        {/* ============================================================
            PHYSICAL OPEN TRAVEL PASSPORT BOOKLET SPREAD
           ============================================================ */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative mx-auto max-w-[980px] grid grid-cols-1 lg:grid-cols-2 rounded-[26px] shadow-[0_36px_110px_rgba(0,0,0,0.85),0_10px_30px_rgba(0,0,0,0.6)]"
        >
          {/* ================= LEFT PAGE: EMBOSSED LEATHER COVER ================= */}
          <div
            className="relative passport-leather rounded-t-[26px] lg:rounded-l-[26px] lg:rounded-tr-none p-7 sm:p-10 flex flex-col justify-between min-h-[540px] sm:min-h-[600px] overflow-hidden border border-white/10"
            style={{
              backgroundColor: cover.bgTo,
              backgroundImage: `linear-gradient(155deg, ${cover.bgFrom} 0%, ${cover.bgTo} 100%), radial-gradient(rgba(255,255,255,0.045) 1px, transparent 0)`,
              backgroundSize: '100% 100%, 5px 5px',
            }}
          >
            {/* Subtle Gold Border Frame */}
            <div
              className="pointer-events-none absolute inset-4 rounded-2xl border"
              style={{ borderColor: `${cover.foil}28` }}
            />

            {/* Realistic Center Book-Spine Shadow */}
            <div
              className="pointer-events-none hidden lg:block absolute top-0 bottom-0 right-0 w-10"
              style={{
                background: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.52) 100%)',
              }}
            />

            {/* Subtle Embossed Postmark Stamp on Lower-Left Leather */}
            <div className="pointer-events-none absolute bottom-10 left-6 opacity-20 flex items-center gap-2 -rotate-6">
              <div className="w-16 h-12 border-2 border-dashed border-amber-200/70 rounded flex items-center justify-center">
                <Plane className="w-6 h-6 text-amber-200" />
              </div>
              <div className="space-y-1.5 w-16">
                <div className="h-0.5 bg-amber-200/70 rounded-full" />
                <div className="h-0.5 bg-amber-200/70 rounded-full" />
                <div className="h-0.5 bg-amber-200/70 rounded-full" />
              </div>
            </div>

            {/* Top Embossed Title */}
            <div className="relative z-10 text-center space-y-2.5 pt-2">
              <h1 className="font-serif-luxury font-bold text-3xl sm:text-[34px] tracking-[0.16em] gold-foil-text">
                TRAVEL PASSPORT
              </h1>
              <div
                className="mx-auto w-56 h-[1.5px]"
                style={{
                  background: `linear-gradient(90deg, transparent, ${cover.foil}aa, transparent)`,
                }}
              />
            </div>

            {/* Center Gold-Foil Globe & Orbiting Airplane */}
            <div className="relative z-10 my-4">
              <GoldGlobeEmblem />
            </div>

            {/* Bottom Traveler Name (Click to Customize!), Rank & e-Passport Symbol */}
            <div className="relative z-10 text-center space-y-3 pb-2">
              {editingName ? (
                <input
                  autoFocus
                  type="text"
                  value={customName}
                  placeholder={user?.name || 'Enter your name...'}
                  onChange={(e) => handleSaveName(e.target.value)}
                  onBlur={() => setEditingName(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
                  className="w-full max-w-xs mx-auto bg-black/30 border border-amber-300/50 rounded-xl px-3 py-1.5 text-center font-serif-luxury font-bold text-3xl text-amber-200 focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="group inline-flex items-center gap-2 cursor-pointer"
                  title="Click to personalize passport name"
                >
                  <span className="font-serif-luxury font-bold text-3xl sm:text-[40px] leading-tight gold-foil-text">
                    {travelerName}
                  </span>
                  <Pencil className="w-3.5 h-3.5 text-amber-300/50 opacity-0 group-hover:opacity-100 transition" />
                </button>
              )}

              <div className="flex items-center justify-center gap-3">
                <span className="w-8 h-[1px]" style={{ backgroundColor: `${cover.foil}77` }} />
                <span
                  className="text-[11px] font-display font-semibold tracking-[0.26em]"
                  style={{ color: `${cover.foil}d6` }}
                >
                  {rank}
                </span>
                <span className="w-8 h-[1px]" style={{ backgroundColor: `${cover.foil}77` }} />
              </div>

              {/* Biometric e-Passport Gold Foil Icon */}
              <div className="pt-3 flex justify-center">
                <svg viewBox="0 0 64 38" className="w-11 h-7 opacity-85">
                  <rect x="3" y="3" width="58" height="32" rx="3" fill="none" stroke={cover.foil} strokeWidth="3.5" />
                  <circle cx="32" cy="19" r="7.5" fill="none" stroke={cover.foil} strokeWidth="3.2" />
                  <line x1="3" y1="19" x2="24.5" y2="19" stroke={cover.foil} strokeWidth="3.2" />
                  <line x1="39.5" y1="19" x2="61" y2="19" stroke={cover.foil} strokeWidth="3.2" />
                </svg>
              </div>
            </div>
          </div>

          {/* ================= RIGHT PAGE: WARM PARCHMENT PAPER ================= */}
          <div className="relative passport-parchment text-[#1f1a15] rounded-b-[26px] lg:rounded-r-[26px] lg:rounded-bl-none p-6 sm:p-8 flex flex-col justify-between min-h-[540px] sm:min-h-[600px] overflow-hidden border-r-[5px] border-r-[#cbb492]">
            {/* Realistic Left Gutter Crease Shadow */}
            <div
              className="pointer-events-none hidden lg:block absolute top-0 bottom-0 left-0 w-9 z-10"
              style={{
                background: 'linear-gradient(to right, rgba(35, 24, 12, 0.34) 0%, rgba(35,24,12,0.08) 45%, transparent 100%)',
              }}
            />

            {/* Stacked Paper Edge Lines on Right */}
            <div className="pointer-events-none absolute top-2 bottom-2 right-0 w-1.5 bg-[repeating-linear-gradient(90deg,#d6c2a3_0px,#b89f7d_1px,#efe3cf_2px)] opacity-80" />

            <AnimatePresence mode="wait">
              {activePage === 1 ? (
                <motion.div
                  key="page-1"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.24 }}
                  className="relative z-10 flex-1 flex flex-col justify-between gap-5 pl-0 lg:pl-3"
                >
                  {/* Top 3-Column Metrics */}
                  <div className="grid grid-cols-3 divide-x divide-[#2d241b]/20 text-center pt-1">
                    <div className="px-2 flex flex-col items-center">
                      <MapPin className="w-5 h-5 text-[#1f1a15] mb-1 stroke-[2.2]" />
                      <div className="font-display font-bold text-3xl sm:text-4xl leading-none tracking-tight">
                        {passport?.countriesCount || 0}
                      </div>
                      <div className="text-[11px] font-semibold text-[#4f4335] leading-tight mt-1.5">
                        Countries<br />Visited
                      </div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#1f1a15] mb-1" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M5 20L9 4M19 20L15 4M12 6v2.5M12 11.5v2.5M12 17v2.5" strokeLinecap="round" />
                      </svg>
                      <div className="font-display font-bold text-3xl sm:text-4xl leading-none tracking-tight">
                        {(passport?.totalDistanceKm || 0).toLocaleString()}
                      </div>
                      <div className="text-[11px] font-semibold text-[#4f4335] leading-tight mt-1.5">
                        km<br />Traveled
                      </div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <Globe className="w-5 h-5 text-[#1f1a15] mb-1 stroke-[2.1]" />
                      <div className="font-display font-bold text-3xl sm:text-4xl leading-none tracking-tight">
                        {passport?.continentsCount || 1}
                      </div>
                      <div className="text-[11px] font-semibold text-[#4f4335] leading-tight mt-1.5">
                        Continents<br />Explored
                      </div>
                    </div>
                  </div>

                  {/* DESTINATIONS Section Divider + Perforated Postage Stamps Grid */}
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="h-[1px] flex-1 bg-[#2d241b]/25" />
                      <span className="text-[11px] font-display font-bold tracking-[0.25em] text-[#2b2218]">
                        DESTINATIONS
                      </span>
                      <div className="h-[1px] flex-1 bg-[#2d241b]/25" />
                    </div>

                    <div className="grid grid-cols-3 gap-3 sm:gap-3.5">
                      {destinationStamps.map((stamp) => (
                        <label
                          key={stamp.id}
                          style={{ transform: `rotate(${stamp.tilt}deg)` }}
                          className="postage-stamp group cursor-pointer transition-transform duration-200 hover:scale-105 hover:rotate-0 hover:z-20 block"
                          title={`Click to customize photo for ${stamp.label}`}
                        >
                          <div className="relative aspect-[4/3] overflow-hidden bg-[#d8cbb8]">
                            <img
                              src={stamp.imageUrl}
                              alt={stamp.label}
                              crossOrigin="anonymous"
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/90 text-[#1f1a15] text-[9px] font-bold">
                                <Upload className="w-2.5 h-2.5" /> Photo
                              </span>
                            </div>
                          </div>
                          <div className="pt-1.5 text-center">
                            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#261e16] truncate">
                              {stamp.label}
                            </div>
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleStampPhotoPick(stamp.label, e.target.files?.[0])}
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* TRAVEL BY Section Divider + Top 3 Modes */}
                  <div className="space-y-3 pb-1">
                    <div className="flex items-center gap-3">
                      <div className="h-[1px] flex-1 bg-[#2d241b]/25" />
                      <span className="text-[11px] font-display font-bold tracking-[0.25em] text-[#2b2218]">
                        TRAVEL BY
                      </span>
                      <div className="h-[1px] flex-1 bg-[#2d241b]/25" />
                    </div>

                    <div
                      className={`grid divide-x divide-[#2d241b]/20 text-center ${
                        topModes.length === 1
                          ? 'grid-cols-1'
                          : topModes.length === 2
                            ? 'grid-cols-2'
                            : 'grid-cols-3'
                      }`}
                    >
                      {topModes.map(([mode, km]) => {
                        const meta = getTransportMeta(mode);
                        const pct = Math.round((km / totalKm) * 100);
                        return (
                          <div key={mode} className="px-2 flex flex-col items-center">
                            <ModeInkIcon mode={mode} className="w-5 h-5 text-[#231c15] mb-1" />
                            <div className="text-xs font-display font-bold text-[#1f1a15]">{meta.label}</div>
                            <div className="text-[11px] font-mono-num font-semibold text-[#473c2f] mt-0.5">
                              {Math.round(km).toLocaleString()} km
                            </div>
                            <div className="text-[10px] font-mono-num text-[#6a5c4b]">({pct}%)</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              ) : (
                /* ================= PAGE 2: AUTHENTIC INKED VISA STAMPS ================= */
                <motion.div
                  key="page-2"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.24 }}
                  className="relative z-10 flex-1 flex flex-col justify-between gap-5 pl-0 lg:pl-3"
                >
                  <div className="flex items-center justify-between border-b border-[#2d241b]/20 pb-3">
                    <div>
                      <div className="text-[10px] font-mono-num tracking-[0.25em] text-[#6a5c4b]">
                        IMMIGRATION & ENTRY LOG
                      </div>
                      <h2 className="font-serif-luxury font-bold text-2xl text-[#1f1a15]">
                        Official Visa Stamps
                      </h2>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold text-lg text-[#1f1a15]">
                        {passport?.earthOrbits || 0}×
                      </div>
                      <div className="text-[10px] font-mono-num text-[#6a5c4b]">EARTH ORBITS</div>
                    </div>
                  </div>

                  {/* Rubber Ink Stamps Collage */}
                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start py-2">
                    {(passport?.cities || []).map((city, idx) => {
                      const ink = VISA_INKS[idx % VISA_INKS.length];
                      const rot = idx % 4 === 0 ? -7 : idx % 4 === 1 ? 6 : idx % 4 === 2 ? -4 : 8;
                      return (
                        <div
                          key={`${city.name}-${idx}`}
                          style={{
                            transform: `rotate(${rot}deg)`,
                            borderColor: ink.border,
                            color: ink.text,
                            backgroundColor: ink.bg,
                          }}
                          className={`${ink.shape} border-2 border-dashed p-3 flex flex-col items-center justify-center text-center aspect-square select-none opacity-85 hover:opacity-100 hover:scale-105 transition`}
                        >
                          <span className="text-[8px] font-mono-num font-bold tracking-[0.2em] uppercase">
                            ★ ADMITTED ★
                          </span>
                          <span className="font-display font-bold text-xs sm:text-sm uppercase leading-tight mt-1 line-clamp-2">
                            {city.name}
                          </span>
                          <span className="text-[9px] font-mono-num font-bold mt-1 px-1.5 py-0.5 border border-current rounded">
                            {(city.countryCode || city.country || 'TD').slice(0, 8).toUpperCase()}
                          </span>
                          <span className="text-[8px] font-mono-num opacity-75 mt-1">
                            {city.date || '2027'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-[#2d241b]/20 flex items-center justify-between text-[10px] font-mono-num text-[#6a5c4b]">
                    <span>PAGE 02 · VERIFIED BY TRAVEL-DUO</span>
                    <span>{passport?.citiesCount || 0} CITIES LOGGED</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Subtle Helpful Footer Hint */}
        <div className="text-center text-xs text-slate-400 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Click your name on the leather cover to personalize it, or click any postage stamp to swap its photo!
          </span>
        </div>
      </div>
    </div>
  );
}
