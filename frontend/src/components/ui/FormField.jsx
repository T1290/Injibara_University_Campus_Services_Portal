import { cloneElement, isValidElement, useId } from 'react';
import { cn } from '../../utils/cn';

export function Field({ label, htmlFor, error, hint, required, children, className }) {
  const generatedId = useId();
  const baseId = htmlFor || generatedId;
  const messageId = error ? `${baseId}-error` : hint ? `${baseId}-hint` : undefined;

  const describedChild = isValidElement(children)
    ? cloneElement(children, {
        'aria-describedby': children.props?.['aria-describedby'] || messageId,
      })
    : children;

  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.04em] text-[#475569]"
        >
          {label}
          {required ? (
            <span className="text-rose-500" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {describedChild}
      {error ? (
        <p
          id={messageId}
          className="animate-fade-in text-xs font-medium text-rose-600"
          role="alert"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs leading-5 text-[#64748B]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const base =
  'w-full min-w-0 rounded-xl border bg-white text-sm text-[#10233F] placeholder:text-[#94A3B8] shadow-sm transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 motion-reduce:transition-none';

function stateClasses(invalid) {
  return invalid
    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
    : 'border-[#E2E8F0] focus:border-[#087A55] focus:ring-[#DDF1E6]';
}

function resolveAriaInvalid(invalid, ariaInvalid) {
  if (ariaInvalid !== undefined) return ariaInvalid;
  return invalid ? true : undefined;
}

export function Input({ className, invalid, 'aria-invalid': ariaInvalid, ...props }) {
  return (
    <input
      aria-invalid={resolveAriaInvalid(invalid, ariaInvalid)}
      className={cn(base, stateClasses(invalid), 'h-10 px-3.5', className)}
      {...props}
    />
  );
}

export function Select({ className, invalid, 'aria-invalid': ariaInvalid, children, ...props }) {
  return (
    <select
      aria-invalid={resolveAriaInvalid(invalid, ariaInvalid)}
      className={cn(base, stateClasses(invalid), 'h-10 px-3 pr-8', className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  invalid,
  'aria-invalid': ariaInvalid,
  rows = 4,
  ...props
}) {
  return (
    <textarea
      rows={rows}
      aria-invalid={resolveAriaInvalid(invalid, ariaInvalid)}
      className={cn(
        base,
        stateClasses(invalid),
        'min-h-[96px] px-3.5 py-2.5 leading-6',
        className
      )}
      {...props}
    />
  );
}