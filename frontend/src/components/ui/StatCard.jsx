import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/cn';

const TONES = {
  green: 'bg-inu-50 text-inu-700 ring-inu-100',
  gold: 'bg-gold-50 text-gold-700 ring-gold-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
};

export default function StatCard({ label, value, hint, icon: Icon, tone = 'green', to, className }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.75rem]">{value}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {Icon ? (
            <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset', TONES[tone] || TONES.green)}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : null}
          {to ? <ArrowUpRight className="h-4 w-4 text-slate-300" aria-hidden="true" /> : null}
        </div>
      </div>
      {hint ? <p className="mt-auto pt-3 text-xs leading-relaxed text-slate-600">{hint}</p> : null}
    </>
  );

  const classes = cn(
    'flex h-full min-w-0 flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_2px_8px_rgba(15,35,50,0.05)]',
    to && 'transition hover:border-inu-200 hover:shadow-lift',
    className
  );

  if (to) {
    return (
      <Link to={to} className={classes}>
        {content}
      </Link>
    );
  }

  return <div className={classes}>{content}</div>;
}
