import { cn } from '../../utils/cn';

export function Field({ label, htmlFor, error, hint, required, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label htmlFor={htmlFor} className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label}
          {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

const base =
  'w-full rounded-xl border bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

function stateClasses(invalid) {
  return invalid
    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
    : 'border-slate-300 focus:border-inu-500 focus:ring-inu-200';
}

export function Input({ className, invalid, ...props }) {
  return <input className={cn(base, stateClasses(invalid), 'h-10 px-3.5', className)} {...props} />;
}

export function Select({ className, invalid, children, ...props }) {
  return (
    <select className={cn(base, stateClasses(invalid), 'h-10 px-3 pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, invalid, rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cn(base, stateClasses(invalid), 'min-h-[96px] px-3.5 py-2.5 leading-6', className)}
      {...props}
    />
  );
}
