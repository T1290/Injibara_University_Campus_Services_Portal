import { cn } from '../../utils/cn';

const TONE_CLASSES = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  green: 'bg-[#EAF5EF] text-[#064E3B] ring-[#C8E3D4]',
  emerald: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  sky: 'bg-sky-100 text-sky-800 ring-sky-200',
  blue: 'bg-blue-100 text-blue-800 ring-blue-200',
  indigo: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  violet: 'bg-violet-100 text-violet-800 ring-violet-200',
  amber: 'bg-amber-100 text-amber-800 ring-amber-200',
  orange: 'bg-orange-100 text-orange-800 ring-orange-200',
  gold: 'bg-gold-100 text-gold-800 ring-gold-200',
  red: 'bg-red-100 text-red-800 ring-red-200',
  rose: 'bg-rose-100 text-rose-800 ring-rose-200',
};

export default function Badge({ tone = 'slate', children, className, dot = false, icon: Icon }) {
  const normalizedTone = String(tone ?? 'slate').toLowerCase();

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
        TONE_CLASSES[normalizedTone] || TONE_CLASSES.slate,
        className
      )}
    >
      {dot ? (
        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      ) : null}
      {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
