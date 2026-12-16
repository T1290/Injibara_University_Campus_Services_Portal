import Badge from './Badge';
import { displayStatusLabel, displayStatusTone } from '../../utils/constants';

export function StatusBadge({ status, className }) {
  return (
    <Badge tone={displayStatusTone(status)} dot className={className}>
      {displayStatusLabel(status)}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }) {
  if (!priority) return <span className="text-sm text-slate-400">—</span>;
  return (
    <Badge tone={displayStatusTone(priority)} className={className}>
      {displayStatusLabel(priority)}
    </Badge>
  );
}
