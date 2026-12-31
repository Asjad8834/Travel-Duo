import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';

export default function ToastBanner() {
  const toast = useTripStore((s) => s.toast);
  if (!toast) return null;

  const palette =
    toast.type === 'success'
      ? 'border-emerald-400/40 bg-emerald-950/90 text-emerald-100'
      : toast.type === 'error'
        ? 'border-rose-400/40 bg-rose-950/90 text-rose-100'
        : 'border-sky-400/40 bg-slate-900/95 text-slate-100';

  const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div
        className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border shadow-2xl backdrop-blur-xl text-xs font-medium ${palette}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
