import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, X, } from 'lucide-react';
import Badge from '../ui/Badge';
import { displayStatusLabel, displayStatusTone } from '../../utils/constants';
export function StatusBadge({ value, label, }) {
    return (<Badge tone={displayStatusTone(value)}>
      {label ?? displayStatusLabel(value)}
    </Badge>);
}
export function PageHeader({ title, description, actions, }) {
    return (<div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#10233F]">
          {title}
        </h2>
        <span className="mt-2 block h-1 w-12 rounded-full bg-gold-400" aria-hidden="true"/>
        <p className="mt-1 text-sm text-[#4f6272]">{description}</p>
      </div>
      {actions && (<div className="flex flex-wrap items-center gap-2.5">{actions}</div>)}
    </div>);
}
export function StatCard({ label, value, subtext, icon, accent = 'green', variant = 'neutral', }) {
    const accentMap = {
        green: 'bg-[#e6f3ec] text-[#0b533b]',
        navy: 'bg-slate-100 text-[#0f233a]',
        amber: 'bg-amber-50 text-amber-700',
        slate: 'bg-sky-50 text-sky-700',
    }[accent];
    const variantMap = {
        neutral: 'border-[#e0ebe5] bg-white',
        success: 'border-emerald-200 bg-emerald-50',
        information: 'border-sky-200 bg-sky-50',
        warning: 'border-amber-200 bg-amber-50',
        danger: 'border-red-200 bg-red-50',
    }[variant] ?? 'border-[#e0ebe5] bg-white';
    return (<div className={`min-w-0 rounded-2xl border border-l-4 p-5 shadow-sm ${variantMap}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#586b7c]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#0f233a] sm:text-[1.75rem]">
            {value}
          </p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accentMap}`}>
          {icon}
        </span>
      </div>
      {subtext && <p className="mt-2.5 text-xs text-[#5d7080]">{subtext}</p>}
    </div>);
}
export function LoadingState({ label = 'Loading records…' }) {
    return (<div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#e0ebe5] bg-white p-8 text-sm font-medium text-[#4f6272]">
      <Loader2 className="h-6 w-6 animate-spin text-[#0b533b]"/>
      <span>{label}</span>
    </div>);
}
export function EmptyState({ icon, title, description, action, }) {
    return (<div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#cddcd4] bg-white px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef6f1] text-[#0b533b]">
        {icon}
      </span>
      <h3 className="mt-4 text-base font-bold text-[#0f233a]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#586b7c]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>);
}
export function ErrorAlert({ message }) {
    return (<div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600"/>
      <span>{message}</span>
    </div>);
}
export function SuccessBanner({ message, onDismiss, }) {
    return (<div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700"/>
        <span>{message}</span>
      </div>
      {onDismiss && (<button type="button" onClick={onDismiss} aria-label="Dismiss message" className="rounded-md p-1 text-emerald-800 hover:bg-emerald-100">
          <X className="h-4 w-4"/>
        </button>)}
    </div>);
}
export function Modal({ open, title, subtitle, onClose, children, maxWidth = 'max-w-lg', }) {
    useEffect(() => {
        if (!open)
            return;
        const onKeyDown = (event) => {
            if (event.key === 'Escape')
                onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);
    if (!open)
        return null;
    return (<div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f233a]/45 p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div className={`max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-[#dce8e1] bg-white shadow-2xl`} onClick={(event) => event.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#eaf1ed] bg-white px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#0f233a]">{title}</h3>
            {subtitle && (<p className="mt-0.5 text-xs text-[#586b7c]">{subtitle}</p>)}
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="rounded-lg p-1.5 text-[#586b7c] transition hover:bg-slate-100 hover:text-[#0f233a]">
            <X className="h-5 w-5"/>
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>);
}
export function ConfirmDialog({ open, title, description, confirmLabel, variant = 'primary', loading = false, error, onConfirm, onCancel, }) {
    return (<Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm leading-6 text-[#3e5263]">{description}</p>
      {error && <div className="mt-4"><ErrorAlert message={error}/></div>}
      <div className="mt-6 flex justify-end gap-2.5">
        <button type="button" onClick={onCancel} disabled={loading} className="rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 disabled:opacity-60">
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={loading} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${variant === 'danger'
            ? 'bg-red-700 hover:bg-red-800'
            : 'bg-[#0b533b] hover:bg-[#08422f]'}`}>
          {loading && <Loader2 className="h-4 w-4 animate-spin"/>}
          {confirmLabel}
        </button>
      </div>
    </Modal>);
}
export function PaginationControls({ pagination, onPageChange, }) {
    if (pagination.totalPages <= 1)
        return null;
    return (<div className="flex flex-col items-center justify-between gap-3 border-t border-[#eaf1ed] px-5 py-3.5 text-xs text-[#586b7c] sm:flex-row">
      <span>
        Showing page <strong className="text-[#0f233a]">{pagination.page}</strong> of{' '}
        <strong className="text-[#0f233a]">{pagination.totalPages}</strong> (
        {pagination.total} total)
      </span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-[#d6e0e6] bg-white px-3 py-1.5 font-semibold text-[#0f233a] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
          <ChevronLeft className="h-3.5 w-3.5"/>
          Previous
        </button>
        <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => onPageChange(pagination.page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-[#d6e0e6] bg-white px-3 py-1.5 font-semibold text-[#0f233a] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
          Next
          <ChevronRight className="h-3.5 w-3.5"/>
        </button>
      </div>
    </div>);
}
