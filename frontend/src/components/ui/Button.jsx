import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:
    'bg-inu-700 text-white shadow-sm hover:bg-inu-800 focus-visible:ring-inu-500 disabled:bg-inu-300',
  secondary:
    'border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-inu-300 hover:bg-inu-50 hover:text-inu-800 focus-visible:ring-inu-400 disabled:text-slate-400',
  subtle: 'bg-inu-50 text-inu-800 hover:bg-inu-100 focus-visible:ring-inu-400 disabled:text-slate-400',
  gold: 'bg-gold-500 text-inu-950 shadow-sm hover:bg-gold-400 focus-visible:ring-gold-300 disabled:bg-gold-200',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:ring-rose-400 disabled:bg-rose-300',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-300',
};

const SIZES = {
  sm: 'h-9 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-sm',
  icon: 'h-9 w-9 justify-center',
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
        'inline-flex items-center justify-center rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {!loading && Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
