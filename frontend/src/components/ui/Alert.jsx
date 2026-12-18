import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

const TONES = {
  success: {
    wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-700',
  },
  error: {
    wrapper: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
  },
  warning: {
    wrapper: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: TriangleAlert,
    iconColor: 'text-amber-600',
  },
  info: {
    wrapper: 'border-[#CFE5D9] bg-[#F4FAF7] text-[#10233F]',
    icon: Info,
    iconColor: 'text-[#087A55]',
  },
};

export default function Alert({ type = 'info', title, children, onDismiss, className }) {
  const tone = TONES[type] || TONES.info;
  const Icon = tone.icon;

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm shadow-sm ${tone.wrapper} ${className || ''}`}
      role="alert"
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-[#10233F]">{title}</p> : null}
        {children ? (
          <div className={title ? 'mt-1 leading-6 text-[#475569]' : 'leading-6 text-[#475569]'}>
            {children}
          </div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-current/70 transition-colors hover:bg-black/5 hover:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/30 motion-reduce:transition-none"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
