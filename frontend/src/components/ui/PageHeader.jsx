import { cn } from '@/utils/cn';

/**
 * Shared forest-green page header banner used across workspace module pages
 * and account pages (Notifications, Profile, Settings, Admin pages).
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
}) {
  return (
    <header
      className={cn(
        'animate-slide-up motion-reduce:animate-none relative overflow-hidden rounded-2xl border border-[#043F30]/30 bg-gradient-to-br from-[#064E3B] via-[#064E3B] to-[#043F30] px-5 py-6 text-white shadow-panel transition-shadow duration-200 sm:rounded-3xl sm:px-7 sm:py-7',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[#043F30]/70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-12 h-24 w-48 rounded-tl-[80px] bg-[#EAB308]/10"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-3xl">
          {eyebrow ? (
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#EAB308]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[1.85rem]">
            {title}
          </h1>
          {title ? (
            <span className="mt-2.5 block h-1 w-14 rounded-full bg-[#EAB308]" aria-hidden="true" />
          ) : null}
          {description ? (
            <p className="mt-2.5 max-w-3xl text-sm leading-6 text-emerald-50/90">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}