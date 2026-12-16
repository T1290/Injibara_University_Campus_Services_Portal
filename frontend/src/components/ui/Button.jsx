import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:
    'bg-[#064E3B] text-white shadow-sm hover:bg-[#075C43] focus-visible:ring-[#087A55] disabled:bg-[#A7C8B8]',
  secondary:
    'border border-[#D6E2DB] bg-white text-[#10233F] shadow-sm hover:border-[#9FCDB8] hover:bg-[#F4FAF7] hover:text-[#064E3B] focus-visible:ring-[#87C7AA] disabled:text-slate-400',
  subtle: 'bg-[#EAF5EF] text-[#064E3B] hover:bg-[#DDEFE7] focus-visible:ring-[#87C7AA] disabled:text-slate-400',
  gold: 'bg-[#EAB308] text-[#10233F] shadow-sm hover:bg-[#F0C22A] focus-visible:ring-[#F6D66A] disabled:bg-[#F3E3A3]',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:ring-rose-400 disabled:bg-rose-300',
  ghost: 'text-[#475569] hover:bg-[#F4F7F6] hover:text-[#10233F] focus-visible:ring-slate-300',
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
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed motion-reduce:transition-none',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {!loading && Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
