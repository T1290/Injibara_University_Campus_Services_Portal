import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/cn';

const TONES = {
  green: 'bg-[#EAF5EF] text-[#064E3B] ring-[#D7EAE1]',
  gold: 'bg-amber-50 text-[#A16207] ring-amber-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
};

export default function StatCard({ label, value, hint, icon: Icon, tone = 'green', to, className }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B]">{label}</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[#10233F] sm:text-[1.75rem]">
            {value}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {Icon ? (
            <span
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-xl ring-1 ring-inset',
                TONES[tone] || TONES.green
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : null}
          {to ? (
            <ArrowUpRight
              className="h-4 w-4 text-slate-300 transition-colors duration-150 group-hover:text-[#064E3B] motion-reduce:transition-none"
              aria-hidden="true"
            />
          ) : null}
        </div>
      </div>
      {hint ? <p className="mt-auto pt-3 text-xs leading-5 text-[#64748B]">{hint}</p> : null}
    </>
  );

  const classes = cn(
    'flex h-full min-w-0 flex-col rounded-2xl border border-[#E2E8F0] border-l-4 border-l-[#064E3B] bg-white p-5 shadow-[0_2px_8px_rgba(15,35,50,0.05)]',
    to &&
      'group transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-[#CFE5D9] hover:shadow-[0_10px_24px_rgba(15,35,50,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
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