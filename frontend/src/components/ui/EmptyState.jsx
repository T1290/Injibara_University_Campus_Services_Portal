import { Inbox } from 'lucide-react';
import { cn } from '../../utils/cn';

const ALLOWED_HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  action,
  headingAs = 'h3',
  className,
}) {
  const Heading = ALLOWED_HEADINGS.has(headingAs) ? headingAs : 'h3';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D7E5DE] bg-white px-6 py-12 text-center transition-colors duration-200 motion-reduce:transition-none',
        className
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF5EF] text-[#064E3B] ring-1 ring-[#D7EAE1]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <Heading className="mt-4 text-base font-bold text-[#10233F]">{title}</Heading>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-6 text-[#64748B]">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
