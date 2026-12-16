import { cn } from '../../utils/cn';

export default function FilterBar({ children, className }) {
  return (
    <div className={cn('grid min-w-0 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_2px_8px_rgba(15,35,50,0.05)] sm:grid-cols-2 xl:grid-cols-4', className)}>
      {children}
    </div>
  );
}
