import { Search } from 'lucide-react';
import { cn } from '../../utils/cn';

export default function SearchField({
  value,
  onChange,
  placeholder = 'Search...',
  label = 'Search',
  className,
  inputClassName,
  ...props
}) {
  return (
    <label className={cn('relative block min-w-0', className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          'h-10 w-full rounded-xl border border-[#E2E8F0] bg-white pl-10 pr-3 text-sm text-[#10233F] shadow-sm outline-none transition placeholder:text-[#94A3B8] focus:border-[#087A55] focus:ring-2 focus:ring-[#DDF1E6]',
          inputClassName
        )}
        {...props}
      />
    </label>
  );
}
