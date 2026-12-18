import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:
    'bg-[#064E3B] text-white shadow-sm hover:bg-[#043F30] active:bg-[#032B21] focus-visible:ring-[#087A55] disabled:bg-[#A7C8B8]',
  secondary:
    'border border-[#D6E2DB] bg-white text-[#10233F] shadow-sm hover:border-[#9FCDB8] hover:bg-[#F4FAF7] hover:text-[#064E3B] active:bg-[#E1EFE8] focus-visible:ring-[#87C7AA] disabled:text-slate-400',
  subtle:
    'bg-[#EAF5EF] text-[#064E3B] hover:bg-[#DDEFE7] active:bg-[#CFE6DC] focus-visible:ring-[#87C7AA] disabled:text-slate-400',
  gold: 'bg-[#EAB308] text-[#10233F] shadow-sm hover:bg-[#F0C22A] active:bg-[#CA8A04] focus-visible:ring-[#F6D66A] disabled:bg-[#F3E3A3]',
  banner:
    'border border-white/30 bg-white/10 text-white shadow-sm hover:bg-white/20 active:bg-white/25 focus-visible:ring-[#EAB308] focus-visible:ring-offset-[#043F30] disabled:opacity-60',
  danger:
    'bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-800 focus-visible:ring-rose-400 disabled:bg-rose-300',
  ghost:
    'text-[#475569] hover:bg-[#F4F7F6] hover:text-[#10233F] active:bg-slate-200/70 focus-visible:ring-slate-300',
};

const SIZES = {
  sm: 'h-9 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-sm',
  icon: 'h-10 w-10 justify-center p-0',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}) {
  const variantKey = String(variant ?? 'primary').toLowerCase();
  const sizeKey = String(size ?? 'md').toLowerCase();

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed motion-reduce:transition-none',
        VARIANTS[variantKey] || VARIANTS.primary,
        SIZES[sizeKey] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : null}
      {!loading && Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
