import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

const TONES = {
  success: {
    wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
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
    wrapper: 'border-sky-200 bg-sky-50 text-sky-900',
    icon: Info,
    iconColor: 'text-sky-600',
  },
};

export default function Alert({ type = 'info', title, children, onDismiss, className }) {
  const tone = TONES[type] || TONES.info;
  const Icon = tone.icon;
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${tone.wrapper} ${className || ''}`} role="alert">
      <Icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${tone.iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? 'mt-0.5 leading-6' : 'leading-6'}>{children}</div> : null}
      </div>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} className="rounded-lg p-1 opacity-60 transition hover:opacity-100" aria-label="Dismiss message">
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}
