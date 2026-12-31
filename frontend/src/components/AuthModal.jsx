import { useState } from 'react';
import { X, Sparkles, Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useTripStore } from '../store/useTripStore';

export default function AuthModal() {
  const open = useAuthStore((s) => s.authModalOpen);
  const close = useAuthStore((s) => s.closeAuthModal);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const showToast = useTripStore((s) => s.showToast);

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeCity, setHomeCity] = useState('New Delhi, India');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        showToast(`Welcome back, ${u.name}!`, 'success');
      } else {
        const u = await register({ name, email, password, homeCity });
        showToast(`Account created! Welcome aboard, ${u.name}.`, 'success');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl studio-glass border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-mono-num mb-2">
              <Sparkles className="w-3 h-3" /> TRAVEL-DUO CLOUD
            </div>
            <h2 className="font-display font-bold text-xl text-white">
              {mode === 'login' ? 'Sign in to your Studio' : 'Create your Passport'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Save unlimited 3D journeys, share interactive links & track your world stats.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-3.5">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Home City</label>
                <input
                  type="text"
                  value={homeCity}
                  onChange={(e) => setHomeCity(e.target.value)}
                  placeholder="New Delhi, India"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-bold text-sm shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          <div className="text-center text-xs text-slate-400 pt-1">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
            >
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
