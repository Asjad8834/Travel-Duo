import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Loader2, Lock, MailCheck, ArrowLeft, RotateCw, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useTripStore } from '../store/useTripStore';

export default function AuthModal() {
  const open = useAuthStore((s) => s.authModalOpen);
  const initialMode = useAuthStore((s) => s.authModalMode);
  const reason = useAuthStore((s) => s.authModalReason);
  const close = useAuthStore((s) => s.closeAuthModal);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const verifyOtp = useAuthStore((s) => s.verifyOtp);
  const resendOtp = useAuthStore((s) => s.resendOtp);
  const showToast = useTripStore((s) => s.showToast);

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'verify'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeCity, setHomeCity] = useState('New Delhi, India');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const otpRefs = useRef([]);

  useEffect(() => {
    if (open) {
      setMode(initialMode || 'login');
      setError('');
      setInfoMsg('');
      setOtpDigits(['', '', '', '', '', '']);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (mode === 'verify') {
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    }
  }, [mode]);

  if (!open) return null;

  const submitOtpCode = async (codeStr) => {
    if (!/^\d{6}$/.test(codeStr)) {
      setError('Please enter all 6 digits from your Travel Passport email.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const u = await verifyOtp(email, codeStr);
      showToast(`Passport verified! Welcome aboard, ${u.name}.`, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed. Check your code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (mode === 'verify') {
      await submitOtpCode(otpDigits.join(''));
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        showToast(`Welcome back, ${u.name}! Downloads & cloud save unlocked.`, 'success');
      } else {
        const res = await register({ name, email, password, homeCity });
        if (res?.requiresVerification) {
          setEmail(res.email || email);
          setOtpDigits(['', '', '', '', '', '']);
          setCooldown(res.cooldownSec || 30);
          setInfoMsg(res.message || 'Passport verification code sent to your inbox!');
          setMode('verify');
        }
      }
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 403 && data?.requiresVerification) {
        setEmail(data.email || email);
        setOtpDigits(['', '', '', '', '', '']);
        setCooldown(30);
        setInfoMsg(data.message || 'Please enter the 6-digit Passport OTP sent to your email.');
        setMode('verify');
      } else {
        setError(data?.message || 'Authentication failed. Check your details.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigitChange = (idx, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[idx] = '';
      setOtpDigits(next);
      return;
    }

    // Handle multi-digit paste or autofill
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((ch, i) => {
        next[i] = ch;
      });
      setOtpDigits(next);
      setError('');
      const focusIdx = Math.min(5, chars.length);
      otpRefs.current[focusIdx]?.focus();
      if (chars.length === 6) {
        submitOtpCode(next.join(''));
      }
      return;
    }

    const next = [...otpDigits];
    next[idx] = cleaned[0];
    setOtpDigits(next);
    setError('');

    if (idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    } else {
      const full = next.join('');
      if (full.length === 6) {
        submitOtpCode(full);
      }
    }
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      const res = await resendOtp(email);
      setCooldown(res.cooldownSec || 30);
      setOtpDigits(['', '', '', '', '', '']);
      setInfoMsg(res.message || 'Fresh Passport code sent!');
      otpRefs.current[0]?.focus();
    } catch (err) {
      const data = err.response?.data;
      if (data?.retryAfterSec) setCooldown(data.retryAfterSec);
      setError(data?.message || 'Could not resend code right now.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl studio-glass border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-mono-num mb-2">
              {mode === 'verify' ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" /> PASSPORT CLEARANCE OTP
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3" /> TRAVEL-DUO ACCOUNT
                </>
              )}
            </div>
            <h2 className="font-display font-bold text-xl text-white">
              {mode === 'verify'
                ? 'Stamp your Passport'
                : mode === 'login'
                  ? 'Sign in to continue'
                  : 'Create your free account'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {mode === 'verify'
                ? `We emailed a 6-digit Travel Passport code to ${email}`
                : reason || 'Export HD travel reels, save unlimited 3D journeys & unlock your Travel Passport.'}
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

        <form onSubmit={handleFormSubmit} className="px-6 pb-6 space-y-3.5">
          {reason && mode !== 'verify' && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 text-xs text-amber-200">
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>Your work & recording stay right here — sign in to unlock export immediately.</span>
            </div>
          )}

          {infoMsg && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-xs text-emerald-200">
              <MailCheck className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{infoMsg}</span>
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
              {error}
            </div>
          )}

          {mode === 'verify' ? (
            /* ================= 6-DIGIT PASSPORT OTP SCREEN ================= */
            <div className="space-y-4 pt-1">
              {/* Mini Gold-Foil Passport Strip */}
              <div className="rounded-2xl p-4 bg-gradient-to-br from-[#10203d] to-[#091326] border border-amber-300/30 text-center space-y-3">
                <div className="text-[10px] font-mono-num tracking-[0.25em] text-amber-300/80">
                  ENTER 6-DIGIT PASSPORT STAMP
                </div>

                <div className="grid grid-cols-6 gap-2">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      className="h-13 w-full rounded-xl bg-[#fbf7ef] border-2 border-dashed border-amber-600/60 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/40 text-center font-mono-num font-bold text-2xl text-[#13223f] focus:outline-none shadow-md transition"
                    />
                  ))}
                </div>

                <div className="text-[11px] text-slate-300/80">
                  Code expires in 10 minutes · Paste all 6 digits directly
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || otpDigits.join('').length < 6}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-bold text-sm shadow-[0_0_25px_rgba(245,158,11,0.3)] hover:brightness-110 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Verify & Unlock Passport
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="flex items-center gap-1 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change email
                </button>

                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || resending}
                  className="flex items-center gap-1.5 text-amber-400 hover:text-amber-300 disabled:text-slate-500 font-semibold transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </button>
              </div>
            </div>
          ) : (
            /* ================= LOGIN / REGISTER FORM ================= */
            <>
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
                {mode === 'login' ? 'Sign In & Unlock' : 'Send Passport OTP'}
              </button>

              <div className="text-center text-xs text-slate-400 pt-1">
                {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                >
                  {mode === 'login' ? 'Sign Up' : 'Sign In'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
