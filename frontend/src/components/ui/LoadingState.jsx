import { Loader2 } from 'lucide-react';

export default function LoadingState({ label = 'Loading…', className }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-14 text-slate-500 ${className || ''}`}>
      <Loader2 className="h-6 w-6 animate-spin text-inu-600" aria-hidden="true" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function PageLoader({ label = 'Preparing your workspace…' }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-inu-700 text-white shadow-lift">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </span>
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
