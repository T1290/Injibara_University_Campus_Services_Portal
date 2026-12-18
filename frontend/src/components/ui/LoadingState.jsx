import { Loader2 } from 'lucide-react';

export default function LoadingState({ label = 'Loading…', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`animate-fade-in flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-[#64748B] ${className}`.trim()}
    >
      <Loader2
        className="h-6 w-6 animate-spin text-[#087A55] motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function PageLoader({ label = 'Preparing your workspace…', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`animate-fade-in flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 ${className}`.trim()}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#064E3B] text-white shadow-[0_16px_32px_rgba(6,78,59,0.25)]">
        <Loader2
          className="h-6 w-6 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      </span>
      <p className="text-center text-sm font-medium text-[#64748B]">{label}</p>
    </div>
  );
}