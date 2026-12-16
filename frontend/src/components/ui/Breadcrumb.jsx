import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

export default function Breadcrumb({ items = [], className }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn('flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-[#64748B]', className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const content = (
          <span className={cn('inline-flex min-w-0 items-center gap-1.5 truncate', isLast ? 'font-semibold text-[#064E3B]' : '')}>
            {index === 0 && item.home ? <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
            <span className="truncate">{item.label}</span>
          </span>
        );
        return (
          <div key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
            {index > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" /> : null}
            {item.to && !isLast ? (
              <Link to={item.to} className="flex min-w-0 items-center rounded-md transition hover:text-[#064E3B]">
                {content}
              </Link>
            ) : (
              content
            )}
          </div>
        );
      })}
    </nav>
  );
}
