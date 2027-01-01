import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  Map,
  Activity,
  Search,
  Star,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  Ban,
  RefreshCw,
  LogOut,
  ArrowLeft,
  Lock,
  Loader2,
  ExternalLink,
  Database,
  Heart,
  Compass,
  Mail,
  Send,
  Bell,
  X,
  CheckSquare,
  Square,
  Copy,
  Plus,
} from 'lucide-react';
import { adminApi } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useTripStore } from '../store/useTripStore';
import { getTransportMeta } from '../engine/transportConfig';

const BADGE_PRESETS = ['OFFICIAL DISPATCH', 'NEW FEATURE', 'ANNOUNCEMENT', 'PERSONAL NOTE'];

function fmtUptime(sec = 0) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AdminPage() {
  const user = useAuthStore((s) => s.user);
  const authLoading = useAuthStore((s) => s.loading);
  const adminLogin = useAuthStore((s) => s.adminLogin);
  const logout = useAuthStore((s) => s.logout);
  const showToast = useTripStore((s) => s.showToast);

  const isAdmin = Boolean(user && user.role === 'admin');

  // Login gate state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState('overview'); // 'overview' | 'users' | 'trips' | 'notifications'
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [tripQuery, setTripQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Multi-select users for bulk mail
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  // Notify / Mail Composer Modal state
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [targetMode, setTargetMode] = useState('single'); // 'single' | 'multiple' | 'all' | 'verified'
  const [composerRecipients, setComposerRecipients] = useState([]); // [{ _id, name, email }]
  const [mailSubject, setMailSubject] = useState('');
  const [mailMessage, setMailMessage] = useState('');
  const [mailBadge, setMailBadge] = useState('OFFICIAL DISPATCH');
  const [mailButtons, setMailButtons] = useState([{ label: '', url: '' }]);
  const [sendingMail, setSendingMail] = useState(false);
  const [mailErr, setMailErr] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, uList, tList, nList] = await Promise.all([
        adminApi.overview(),
        adminApi.users(userQuery),
        adminApi.trips(tripQuery),
        adminApi.notifications(),
      ]);
      setOverview(ov);
      setUsers(uList);
      setTrips(tList);
      setNotifications(nList);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAll();
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    const t = setTimeout(() => {
      adminApi.users(userQuery).then(setUsers).catch(() => {});
    }, 240);
    return () => clearTimeout(t);
  }, [userQuery, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    const t = setTimeout(() => {
      adminApi.trips(tripQuery).then(setTrips).catch(() => {});
    }, 240);
    return () => clearTimeout(t);
  }, [tripQuery, isAdmin]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginErr('');
    setLoggingIn(true);
    try {
      await adminLogin(email, password);
      setPassword('');
      showToast('Administrator access granted.', 'success');
    } catch (err) {
      setLoginErr(err.response?.data?.message || 'Invalid administrator credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

  // ==================== MAIL COMPOSER HELPERS ====================
  const openNotifySingle = (u) => {
    setTargetMode('single');
    setComposerRecipients([{ _id: u._id, name: u.name, email: u.email }]);
    setMailErr('');
    setNotifyOpen(true);
  };

  const openNotifySelected = () => {
    const picked = users
      .filter((u) => selectedUserIds.includes(u._id))
      .map((u) => ({ _id: u._id, name: u.name, email: u.email }));
    if (!picked.length) return;
    setTargetMode(picked.length === 1 ? 'single' : 'multiple');
    setComposerRecipients(picked);
    setMailErr('');
    setNotifyOpen(true);
  };

  const openNotifyAll = (mode = 'all') => {
    setTargetMode(mode);
    setComposerRecipients([]);
    setMailErr('');
    setNotifyOpen(true);
  };

  const reuseNotificationTemplate = (n) => {
    setTargetMode(n.targetMode === 'verified' ? 'verified' : 'all');
    setComposerRecipients([]);
    setMailSubject(n.subject || '');
    setMailMessage(n.message || '');
    setMailBadge(n.badgeLabel || 'OFFICIAL DISPATCH');
    if (Array.isArray(n.buttons) && n.buttons.length > 0) {
      setMailButtons(n.buttons.map((b) => ({ label: b.label || '', url: b.url || '' })));
    } else if (n.ctaLabel || n.ctaUrl) {
      setMailButtons([{ label: n.ctaLabel || '', url: n.ctaUrl || '' }]);
    } else {
      setMailButtons([{ label: '', url: '' }]);
    }
    setMailErr('');
    setNotifyOpen(true);
  };

  const handleSendMail = async (e) => {
    e.preventDefault();
    setMailErr('');

    if ((targetMode === 'single' || targetMode === 'multiple') && composerRecipients.length === 0) {
      setMailErr('Please select at least one recipient, or switch to All Users.');
      return;
    }

    const validButtons = mailButtons
      .map((b) => ({ label: b.label.trim(), url: b.url.trim() }))
      .filter((b) => b.label && b.url);

    setSendingMail(true);
    try {
      const res = await adminApi.notify({
        targetMode,
        userIds: composerRecipients.map((r) => r._id),
        subject: mailSubject,
        message: mailMessage,
        badgeLabel: mailBadge,
        buttons: validButtons,
      });
      showToast(res.message || 'Passport Dispatch sent!', 'success');
      setNotifyOpen(false);
      setMailSubject('');
      setMailMessage('');
      setMailButtons([{ label: '', url: '' }]);
      setSelectedUserIds([]);
      if (res.log) {
        setNotifications((prev) => [res.log, ...prev]);
      }
    } catch (err) {
      setMailErr(err.response?.data?.message || 'Failed to send email.');
    } finally {
      setSendingMail(false);
    }
  };

  const toggleSelectUser = (id) => {
    setSelectedUserIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allVisibleSelected = users.length > 0 && users.every((u) => selectedUserIds.includes(u._id));
  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(users.map((u) => u._id));
    }
  };

  // ==================== USER / TRIP / LOG ACTIONS ====================
  const handleToggleVerify = async (u) => {
    setBusyId(u._id);
    try {
      const updated = await adminApi.updateUser(u._id, { isVerified: !u.isVerified });
      setUsers((prev) => prev.map((item) => (item._id === u._id ? { ...item, ...updated } : item)));
      showToast(updated.isVerified ? `Verified ${u.name}` : `Unverified ${u.name}`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBan = async (u) => {
    setBusyId(u._id);
    try {
      const updated = await adminApi.updateUser(u._id, { isBanned: !u.isBanned });
      setUsers((prev) => prev.map((item) => (item._id === u._id ? { ...item, ...updated } : item)));
      showToast(updated.isBanned ? `Suspended ${u.name}` : `Restored ${u.name}`, 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user "${u.name}" (${u.email}) and all of their saved trips?`)) return;
    setBusyId(u._id);
    try {
      await adminApi.deleteUser(u._id);
      setUsers((prev) => prev.filter((item) => item._id !== u._id));
      setSelectedUserIds((prev) => prev.filter((id) => id !== u._id));
      showToast(`Deleted user ${u.email}`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (t) => {
    setBusyId(t._id);
    try {
      const updated = await adminApi.updateTrip(t._id, { isFeatured: !t.isFeatured });
      setTrips((prev) => prev.map((item) => (item._id === t._id ? { ...item, isFeatured: updated.isFeatured } : item)));
      showToast(updated.isFeatured ? `Featured "${t.title}" on Explore` : `Unfeatured "${t.title}"`, 'success');
    } catch {
      showToast('Could not update featured status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublic = async (t) => {
    setBusyId(t._id);
    try {
      const updated = await adminApi.updateTrip(t._id, { isPublic: !t.isPublic });
      setTrips((prev) => prev.map((item) => (item._id === t._id ? { ...item, isPublic: updated.isPublic } : item)));
      showToast(updated.isPublic ? `Published "${t.title}"` : `Hidden "${t.title}" from Explore`, 'info');
    } catch {
      showToast('Could not update visibility.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTrip = async (t) => {
    if (!window.confirm(`Permanently delete trip "${t.title}"?`)) return;
    setBusyId(t._id);
    try {
      await adminApi.deleteTrip(t._id);
      setTrips((prev) => prev.filter((item) => item._id !== t._id));
      showToast(`Deleted trip "${t.title}"`, 'info');
    } catch {
      showToast('Could not delete trip.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      await adminApi.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      showToast('Log removed.', 'info');
    } catch {
      showToast('Could not delete log.', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#050811]">
        <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
      </div>
    );
  }

  // ==================== RESTRICTED ADMIN LOGIN GATE ====================
  if (!isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.1),_transparent_50%),#050811]">
        <div className="w-full max-w-md rounded-3xl studio-glass border border-white/12 p-7 shadow-[0_30px_100px_rgba(0,0,0,0.85)] space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <div className="text-[10px] font-mono-num uppercase tracking-[0.25em] text-amber-400/90">
              RESTRICTED ACCESS
            </div>
            <h1 className="font-display font-bold text-2xl text-white">Administrator Sign In</h1>
            <p className="text-xs text-slate-400">
              This console is restricted to the authorized Travel-Duo administrator.
            </p>
          </div>

          {user && user.role !== 'admin' && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200 text-center">
              Signed in as <span className="font-semibold">{user.email}</span> (standard user). Enter administrator credentials below to switch.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-3.5">
            {loginErr && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
                {loginErr}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@domain.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-bold text-sm shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
              Authenticate Console
            </button>
          </form>

          <div className="text-center pt-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Travel-Duo Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHORIZED ADMIN COMMAND CENTER ====================
  const modeEntries = Object.entries(overview?.telemetry?.modeDistances || {}).sort((a, b) => b[1] - a[1]);
  const totalModeKm = Math.max(1, modeEntries.reduce((s, [, v]) => s + v, 0));

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#050811] text-slate-100">
      {/* Admin Top Header */}
      <header className="h-15 px-5 border-b border-white/[0.08] bg-[#080d1a]/95 backdrop-blur-xl flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.3)]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-sm text-white">Travel-Duo Admin Console</h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono-num font-bold text-amber-300">
                ROOT
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num">{user.email}</div>
          </div>
        </div>

        {/* Tab Switcher */}
        <nav className="flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/[0.07] p-1 overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'trips', label: `Trips (${trips.length})`, icon: Map },
            { id: 'notifications', label: `Notifications (${notifications.length})`, icon: Bell },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  active ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNotifyAll('all')}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-200 text-xs font-semibold transition cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" /> Broadcast Mail
          </button>

          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <Link
            to="/"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-200 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Studio
          </Link>

          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <main className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* ==================== OVERVIEW TAB ==================== */}
          {tab === 'overview' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-xs">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-2 text-emerald-300 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <Database className="w-3.5 h-3.5" />
                    MongoDB {overview?.system?.db?.connected ? 'Connected' : 'Disconnected'}
                  </span>
                  <span className="text-slate-400 font-mono-num">
                    Uptime: {fmtUptime(overview?.system?.uptimeSec)}
                  </span>
                  <span className="hidden sm:inline text-slate-500 font-mono-num">
                    Node {overview?.system?.nodeVersion || 'v25'}
                  </span>
                </div>
                <span className="text-[11px] font-mono-num text-amber-300">
                  Single-Admin Lock Active
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl studio-card space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total Users</span>
                    <Users className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="font-display font-bold text-3xl text-white">
                    {overview?.users?.total ?? '—'}
                  </div>
                  <div className="text-[11px] font-mono-num text-emerald-400">
                    {overview?.users?.verified ?? 0} verified · {overview?.users?.pending ?? 0} pending ·{' '}
                    <span className="text-rose-400">{overview?.users?.banned ?? 0} banned</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl studio-card space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Saved Trips</span>
                    <Map className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="font-display font-bold text-3xl text-white">
                    {overview?.trips?.total ?? '—'}
                  </div>
                  <div className="text-[11px] font-mono-num text-amber-300">
                    {overview?.trips?.featured ?? 0} featured · {overview?.trips?.public ?? 0} public
                  </div>
                </div>

                <div className="p-5 rounded-2xl studio-card space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Platform Distance</span>
                    <Compass className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="font-display font-bold text-3xl text-white font-mono-num">
                    {(overview?.telemetry?.totalDistanceKm || 0).toLocaleString()}{' '}
                    <span className="text-base text-slate-400">km</span>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400">
                    {((overview?.telemetry?.totalDistanceKm || 0) / 40075).toFixed(2)}× Earth orbits
                  </div>
                </div>

                <div className="p-5 rounded-2xl studio-card space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Engagement</span>
                    <Heart className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="font-display font-bold text-3xl text-white font-mono-num">
                    {(overview?.telemetry?.totalViews || 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] font-mono-num text-rose-300">
                    views · {(overview?.telemetry?.totalLikes || 0).toLocaleString()} likes
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="p-5 rounded-2xl studio-card space-y-4">
                  <h2 className="font-display font-bold text-sm text-white">Transport Modes Across Platform</h2>
                  <div className="space-y-3">
                    {modeEntries.length === 0 ? (
                      <p className="text-xs text-slate-500">No route telemetry yet.</p>
                    ) : (
                      modeEntries.map(([mode, km]) => {
                        const meta = getTransportMeta(mode);
                        const pct = Math.round((km / totalModeKm) * 100);
                        return (
                          <div key={mode} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-200 font-medium">
                                {meta.emoji} {meta.label}
                              </span>
                              <span className="font-mono-num text-slate-400">
                                {Math.round(km).toLocaleString()} km ({pct}%)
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
                      })
                    )}
                  </div>
                </div>

                <div className="p-5 rounded-2xl studio-card space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-sm text-white">Recent Accounts</h2>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      View all →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(overview?.recentUsers || []).map((u) => (
                      <div
                        key={u._id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                            {u.name}
                            {u.role === 'admin' && (
                              <span className="px-1.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono-num">
                                ADMIN
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{u.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openNotifySingle(u)}
                          className="px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 text-[10px] font-semibold cursor-pointer shrink-0"
                        >
                          Notify
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-2xl studio-card space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-sm text-white">Latest Journeys</h2>
                    <button
                      type="button"
                      onClick={() => setTab('trips')}
                      className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Moderate →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(overview?.recentTrips || []).map((t) => (
                      <div
                        key={t._id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{t.title}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {t.ownerName} · {(t.stats?.totalDistanceKm || 0).toLocaleString()} km
                          </div>
                        </div>
                        {t.isFeatured && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== USERS MANAGEMENT + MULTI-SELECT MAIL TAB ==================== */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      placeholder="Search username or email..."
                      className="w-full bg-transparent text-xs text-white focus:outline-none"
                    />
                  </div>

                  {selectedUserIds.length > 0 && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/40">
                      <span className="text-xs font-semibold text-violet-200">
                        {selectedUserIds.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={openNotifySelected}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold transition cursor-pointer"
                      >
                        <Mail className="w-3 h-3" /> Notify Selected ({selectedUserIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedUserIds([])}
                        className="text-[11px] text-slate-300 hover:text-white px-1 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openNotifyAll('verified')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-400" /> Verified Users
                  </button>
                  <button
                    type="button"
                    onClick={() => openNotifyAll('all')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:brightness-110 text-white text-xs font-bold shadow-[0_0_22px_rgba(139,92,246,0.35)] transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Broadcast to All Users
                  </button>
                </div>
              </div>

              <div className="rounded-2xl studio-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                      <th className="py-3 pl-4 pr-2 w-10">
                        <button
                          type="button"
                          onClick={toggleSelectAllVisible}
                          className="text-slate-400 hover:text-amber-300 transition cursor-pointer"
                          title={allVisibleSelected ? 'Deselect all' : 'Select all'}
                        >
                          {allVisibleSelected ? (
                            <CheckSquare className="w-4 h-4 text-violet-400" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                      <th className="py-3 px-3">User</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Trips / Distance</th>
                      <th className="py-3 px-3">Joined</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {users.map((u) => {
                      const isSelfAdmin = u.role === 'admin';
                      const busy = busyId === u._id;
                      const selected = selectedUserIds.includes(u._id);
                      return (
                        <tr
                          key={u._id}
                          className={`transition ${selected ? 'bg-violet-500/[0.08]' : 'hover:bg-white/[0.02]'}`}
                        >
                          <td className="py-3 pl-4 pr-2">
                            <button
                              type="button"
                              onClick={() => toggleSelectUser(u._id)}
                              className="text-slate-400 hover:text-violet-300 transition cursor-pointer"
                            >
                              {selected ? (
                                <CheckSquare className="w-4 h-4 text-violet-400" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-slate-950 shrink-0"
                                style={{ backgroundColor: u.avatarColor || '#f59e0b' }}
                              >
                                {u.name?.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-semibold text-white flex items-center gap-1.5">
                                  {u.name}
                                  {isSelfAdmin && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-amber-300 text-[9px] font-mono-num">
                                      ADMIN
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-semibold border ${
                                u.isBanned
                                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                  : u.isVerified
                                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                    : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                              }`}
                            >
                              {u.isBanned ? 'Suspended' : u.isVerified ? 'Verified' : 'Pending OTP'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono-num text-slate-300">
                            {u.tripsCount || 0} trips · {(u.totalKm || 0).toLocaleString()} km
                          </td>
                          <td className="py-3 px-3 font-mono-num text-slate-400">{fmtDate(u.createdAt)}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {/* Notify Single User Button (matches reference!) */}
                              <button
                                type="button"
                                onClick={() => openNotifySingle(u)}
                                className="px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/28 border border-violet-400/40 text-violet-200 text-[11px] font-semibold transition cursor-pointer"
                              >
                                Notify
                              </button>

                              {!isSelfAdmin && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleVerify(u)}
                                    title={u.isVerified ? 'Mark unverified' : 'Verify email manually'}
                                    className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                      u.isVerified
                                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                        : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-emerald-300'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleBan(u)}
                                    title={u.isBanned ? 'Unsuspend account' : 'Suspend account'}
                                    className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                      u.isBanned
                                        ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                                        : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-amber-300'
                                    }`}
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeleteUser(u)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-semibold transition cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TRIPS & EXPLORE MODERATION TAB ==================== */}
          {tab === 'trips' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-white">Trips & Explore Moderation ({trips.length})</h2>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={tripQuery}
                    onChange={(e) => setTripQuery(e.target.value)}
                    placeholder="Search title, owner, city..."
                    className="w-full bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-2xl studio-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Journey</th>
                      <th className="py-3 px-4">Creator</th>
                      <th className="py-3 px-4">Stats</th>
                      <th className="py-3 px-4">Visibility</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {trips.map((t) => {
                      const busy = busyId === t._id;
                      return (
                        <tr key={t._id} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4 max-w-xs">
                            <div className="font-semibold text-white truncate flex items-center gap-1.5">
                              {t.isFeatured && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                              {t.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {(t.stops || []).map((s) => s.name).join(' → ')}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-300">{t.ownerName || 'Travel-Duo'}</td>
                          <td className="py-3 px-4 font-mono-num text-slate-300">
                            {(t.stats?.totalDistanceKm || 0).toLocaleString()} km · {t.views || 0} views · {t.likes || 0} ♥
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num ${
                                  t.isPublic ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700/60 text-slate-300'
                                }`}
                              >
                                {t.isPublic ? 'Public' : 'Private'}
                              </span>
                              {t.isFeatured && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono-num">
                                  Featured
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleFeatured(t)}
                                title={t.isFeatured ? 'Remove from Featured' : 'Pin as Featured on Explore'}
                                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                  t.isFeatured
                                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${t.isFeatured ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleTogglePublic(t)}
                                title={t.isPublic ? 'Hide from Explore' : 'Make Public on Explore'}
                                className="p-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                              >
                                {t.isPublic ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              {t.slug && (
                                <Link
                                  to={`/trip/${t.slug}`}
                                  target="_blank"
                                  title="Open shared trip"
                                  className="p-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-slate-400 hover:text-sky-300 transition"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteTrip(t)}
                                title="Delete trip"
                                className="p-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== NOTIFICATIONS / SENT MAILS TAB ==================== */}
          {tab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-white">
                    Sent Passport Dispatches ({notifications.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    History of all individual, multi-user, and broadcast emails sent via Resend.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNotifyAll('all')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:brightness-110 text-white text-xs font-bold shadow-[0_0_22px_rgba(139,92,246,0.35)] transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Compose New Dispatch
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="rounded-2xl studio-card p-12 text-center space-y-3">
                  <Bell className="w-8 h-8 mx-auto text-slate-500" />
                  <p className="text-sm text-slate-300 font-medium">No emails dispatched yet</p>
                  <p className="text-xs text-slate-500">
                    Click <strong>Notify</strong> on any user row, select multiple users, or click <strong>Broadcast to All Users</strong> to send your first Passport Dispatch!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div key={n._id} className="rounded-2xl studio-card p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-mono-num font-bold">
                              {n.badgeLabel || 'OFFICIAL DISPATCH'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/35 text-violet-200 text-[10px] font-mono-num uppercase">
                              {n.targetMode === 'all'
                                ? 'All Users'
                                : n.targetMode === 'verified'
                                  ? 'Verified Users'
                                  : n.targetMode === 'multiple'
                                    ? `${n.recipients?.length || 0} Selected`
                                    : 'Single User'}
                            </span>
                            <span className="text-[11px] font-mono-num text-emerald-300">
                              ✓ {n.sentCount} sent
                            </span>
                            {n.failedCount > 0 && (
                              <span className="text-[11px] font-mono-num text-rose-400">
                                ✕ {n.failedCount} failed
                              </span>
                            )}
                          </div>
                          <h3 className="font-display font-bold text-base text-white">{n.subject}</h3>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] font-mono-num text-slate-500 mr-2">
                            {fmtDateTime(n.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => reuseNotificationTemplate(n)}
                            title="Reuse subject & message"
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Reuse
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNotification(n._id)}
                            title="Delete log"
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 whitespace-pre-line bg-black/25 rounded-xl p-3 border border-white/[0.05]">
                        {n.message}
                      </p>

                      {(n.buttons?.length > 0 || (n.ctaLabel && n.ctaUrl)) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {(n.buttons?.length > 0 ? n.buttons : [{ label: n.ctaLabel, url: n.ctaUrl }]).map((b, bIdx) => (
                            <a
                              key={bIdx}
                              href={b.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/12 border border-amber-400/30 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 transition"
                            >
                              {b.label} <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      )}

                      {n.recipients?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] font-mono-num text-slate-500 uppercase mr-1">To:</span>
                          {n.recipients.slice(0, 8).map((r, idx) => (
                            <span
                              key={`${r.email}-${idx}`}
                              className={`px-2 py-0.5 rounded-full text-[10px] border ${
                                r.status === 'failed'
                                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                  : 'bg-white/[0.04] border-white/10 text-slate-300'
                              }`}
                            >
                              {r.name ? `${r.name} · ` : ''}
                              {r.email}
                            </span>
                          ))}
                          {n.recipients.length > 8 && (
                            <span className="text-[10px] font-mono-num text-slate-400">
                              +{n.recipients.length - 8} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ==================== PASSPORT MAIL COMPOSER MODAL ==================== */}
      {notifyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !sendingMail && setNotifyOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl studio-glass border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-white">Send Passport Dispatch Email</h3>
                  <p className="text-[11px] text-slate-400">
                    Personalized Travel Passport HTML mail via Resend
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={sendingMail}
                onClick={() => setNotifyOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendMail} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
              {mailErr && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
                  {mailErr}
                </div>
              )}

              {/* Audience Mode Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                  Recipients
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (composerRecipients.length === 0 && users.length > 0) {
                        setComposerRecipients([{ _id: users[0]._id, name: users[0].name, email: users[0].email }]);
                      }
                      setTargetMode(composerRecipients.length > 1 ? 'multiple' : 'single');
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      targetMode === 'single' || targetMode === 'multiple'
                        ? 'bg-violet-500/20 border-violet-400/70 text-violet-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Selected ({composerRecipients.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetMode('verified')}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      targetMode === 'verified'
                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Verified ({overview?.users?.verified ?? users.filter((u) => u.isVerified).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetMode('all')}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      targetMode === 'all'
                        ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    All Users ({overview?.users?.total ?? users.length})
                  </button>
                </div>

                {/* Selected Recipients Pills + Quick Add Picker */}
                {(targetMode === 'single' || targetMode === 'multiple') && (
                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/[0.08] space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {composerRecipients.map((r) => (
                        <span
                          key={r._id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-[11px] text-violet-100"
                        >
                          <span className="font-semibold">{r.name}</span>
                          <span className="text-violet-300/80">({r.email})</span>
                          <button
                            type="button"
                            onClick={() =>
                              setComposerRecipients((prev) => prev.filter((item) => item._id !== r._id))
                            }
                            className="hover:text-white cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {composerRecipients.length === 0 && (
                        <span className="text-[11px] text-slate-500">Pick users below to add recipients...</span>
                      )}
                    </div>

                    {/* Quick dropdown to add more users directly inside modal */}
                    <select
                      value=""
                      onChange={(e) => {
                        const found = users.find((u) => u._id === e.target.value);
                        if (found && !composerRecipients.some((r) => r._id === found._id)) {
                          const next = [...composerRecipients, { _id: found._id, name: found.name, email: found.email }];
                          setComposerRecipients(next);
                          setTargetMode(next.length > 1 ? 'multiple' : 'single');
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1424] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-violet-400/60"
                    >
                      <option value="">+ Add another user to this email...</option>
                      {users
                        .filter((u) => !composerRecipients.some((r) => r._id === u._id))
                        .map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.name} — {u.email}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Passport Stamp Badge */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                  Passport Dispatch Stamp
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BADGE_PRESETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setMailBadge(b)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono-num font-bold border transition cursor-pointer ${
                        mailBadge === b
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                          : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  placeholder="e.g. New 3D Travel Passport & Reel Export Live!"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Message <span className="text-slate-500">(each user is greeted by their own name)</span>
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={4000}
                  value={mailMessage}
                  onChange={(e) => setMailMessage(e.target.value)}
                  placeholder="Write your announcement, update, or personal message here..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60 resize-y"
                />
              </div>

              {/* Optional Action Buttons (Supports 1 to 4 CTA buttons side-by-side in the email!) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Optional Action Buttons ({mailButtons.length}/4)
                  </label>
                  {mailButtons.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setMailButtons((prev) => [...prev, { label: '', url: '' }])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Another Button
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {mailButtons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_auto] gap-2 items-center p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.07]"
                    >
                      <input
                        type="text"
                        maxLength={50}
                        value={btn.label}
                        onChange={(e) => {
                          const next = [...mailButtons];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setMailButtons(next);
                        }}
                        placeholder={idx === 0 ? 'Button 1 Label (Primary)' : `Button ${idx + 1} Label`}
                        className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/50"
                      />
                      <input
                        type="url"
                        maxLength={300}
                        value={btn.url}
                        onChange={(e) => {
                          const next = [...mailButtons];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setMailButtons(next);
                        }}
                        placeholder="https://example.com"
                        className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/50"
                      />
                      {mailButtons.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setMailButtons((prev) => prev.filter((_, i) => i !== idx))}
                          title="Remove button"
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer justify-self-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="hidden sm:block w-8" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-white/[0.08]">
                <button
                  type="button"
                  disabled={sendingMail}
                  onClick={() => setNotifyOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingMail}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-bold text-xs shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
                >
                  {sendingMail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  {sendingMail
                    ? 'Dispatching...'
                    : targetMode === 'all'
                      ? 'Send to All Users'
                      : targetMode === 'verified'
                        ? 'Send to Verified Users'
                        : `Send to ${composerRecipients.length} User${composerRecipients.length === 1 ? '' : 's'}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
