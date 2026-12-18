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
    <div className={cn('group min-w-0 space-y-1.5', className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#475569] transition-colors duration-150 group-focus-within:text-[#087A55] motion-reduce:transition-none"
        >
          <span className="truncate">{label}</span>
          {required ? (
            <span
              className="inline-block text-xs leading-none text-rose-500"
              aria-hidden="true"
              title="Required"
            >
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className="relative min-w-0">{describedChild}</div>

      {error ? (
        <p
          id={messageId}
          className="animate-fade-in flex items-center gap-1.5 text-xs font-medium text-rose-600"
          role="alert"
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs leading-5 text-[#64748B]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const base = [
  'w-full min-w-0 rounded-xl border bg-white text-sm text-[#10233F]',
  'placeholder:text-[#94A3B8]',
  // Crisp inlaid elevation + subtle inner top sheen (keeps bg-white untouched)
  'shadow-[0_1px_2px_rgba(16,35,63,0.04),inset_0_1px_0_rgba(255,255,255,0.9)]',
  'transition-[border-color,box-shadow,transform] duration-150 ease-out',
  'focus:outline-none focus:ring-3 focus:ring-offset-0',
  'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 disabled:shadow-none',
  'motion-reduce:transition-none',
].join(' ');

function stateClasses(invalid) {
  return invalid
    ? 'border-rose-300 hover:border-rose-400 focus:border-rose-500 focus:ring-rose-200/70'
    : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus:border-[#087A55] focus:ring-[#DDF1E6] focus:shadow-[0_2px_8px_-2px_rgba(8,122,85,0.14)]';
}

function resolveAriaInvalid(invalid, ariaInvalid) {
  if (ariaInvalid !== undefined) return ariaInvalid;
  return invalid ? true : undefined;
}

export function Input({ className, invalid, 'aria-invalid': ariaInvalid, ...props }) {
  return (
    <input
      aria-invalid={resolveAriaInvalid(invalid, ariaInvalid)}
      className={cn(base, stateClasses(invalid), 'h-10.5 px-3.5', className)}
      {...props}
    />
  );
}

export function Select({ className, invalid, 'aria-invalid': ariaInvalid, children, ...props }) {
  return (
    <div className="relative min-w-0">
      <select
        aria-invalid={resolveAriaInvalid(invalid, ariaInvalid)}
        className={cn(
          base,
          stateClasses(invalid),
          'h-10.5 appearance-none pl-3.5 pr-9',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        className={cn(
          'pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 transition-colors duration-150',
          invalid ? 'text-rose-400' : 'text-[#64748B] group-focus-within:text-[#087A55]'
        )}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m6 8 4 4 4-4" />
      </svg>
    </div>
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
        'min-h-[96px] resize-y px-3.5 py-2.5 leading-6',
        className
      )}
      {...props}
    />
  );
}