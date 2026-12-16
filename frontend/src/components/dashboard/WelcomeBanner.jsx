import campusGate from '@/assets/Injibara_University_Campus_Gate.jpg';
import { cn } from '@/utils/cn';

/**
 * Shared forest-green workspace welcome hero banner modelled on the Student
 * Workspace header.
 */
export default function WelcomeBanner({
  eyebrow,
  title,
  description,
  actions,
  headingAs = 'h1',
  className,
  children,
}) {
  const Heading = headingAs;

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-3xl border border-[#043F30]/30 bg-gradient-to-br from-[#064E3B] via-[#064E3B] to-[#043F30] text-white shadow-panel',
        className,
      )}
    >
      <img
        src={campusGate}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-15"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#043F30]/90 via-[#064E3B]/80 to-[#043F30]/75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#EAB308]/10 blur-2xl"
      />
      <div className="relative flex min-h-[180px] flex-col justify-between gap-5 p-6 sm:flex-row sm:items-end sm:p-8">
        <div className="min-w-0 max-w-2xl">
          {eyebrow ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EAB308]">
              {eyebrow}
            </p>
          ) : null}
          <Heading className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {title}
          </Heading>
          {title ? (
            <span className="mt-2.5 block h-1 w-14 rounded-full bg-[#EAB308]" aria-hidden="true" />
          ) : null}
          {description ? (
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
        ) : null}
      </div>
    </section>
  );
}
