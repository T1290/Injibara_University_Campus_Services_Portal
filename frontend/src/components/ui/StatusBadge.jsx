import Badge from './Badge';
import { displayStatusLabel, displayStatusTone } from '../../utils/constants';
import { cn } from '../../utils/cn';

function EmptyBadge() {
  return (
    <span className="text-sm text-slate-400" aria-label="Not specified">
      —
    </span>
  );
}

export function StatusBadge({ status, className }) {
  if (!status) return <EmptyBadge />;
  return (
    <Badge
      tone={displayStatusTone(status)}
      dot
      className={cn('whitespace-nowrap', className)}
    >
      {displayStatusLabel(status)}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }) {
  if (!priority) return <EmptyBadge />;
  return (
    <Badge
      tone={displayStatusTone(priority)}
      className={cn('whitespace-nowrap', className)}
    >
      {displayStatusLabel(priority)}
    </Badge>
  );
}