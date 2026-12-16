import { ChevronLeft, ChevronRight } from 'lucide-react';
import Badge from '../ui/Badge';
import UiModal from '../ui/Modal';
import UiPageHeader from '../ui/PageHeader';
import UiEmptyState from '../ui/EmptyState';
import UiLoadingState from '../ui/LoadingState';
import UiAlert from '../ui/Alert';
import Button from '../ui/Button';
import { displayStatusLabel, displayStatusTone } from '../../utils/constants';

export function StatusBadge({ value, label, }) {
    return (<Badge tone={displayStatusTone(value)} dot>
      {label ?? displayStatusLabel(value)}
    </Badge>);
}

export function PageHeader({ title, description, actions, }) {
    return (<UiPageHeader eyebrow="System Administration" title={title} description={description} actions={actions} />);
}

export function StatCard({ label, value, subtext, icon, accent = 'green', variant = 'neutral', }) {
    const accentMap = {
        green: 'bg-[#EAF5EF] text-[#064E3B] ring-[#D7EAE1]',
        navy: 'bg-slate-100 text-[#10233F] ring-slate-200',
        amber: 'bg-amber-50 text-amber-700 ring-amber-100',
        slate: 'bg-sky-50 text-sky-700 ring-sky-100',
    };
    const variantMap = {
        neutral: 'border-[#E2E8F0] bg-white',
        success: 'border-emerald-200 bg-emerald-50/40',
        information: 'border-sky-200 bg-sky-50/40',
        warning: 'border-amber-200 bg-amber-50/40',
        danger: 'border-rose-200 bg-rose-50/40',
    };
    const accentClass = accentMap[accent] || accentMap.green;
    const variantClass = variantMap[variant] || variantMap.neutral;
    return (<div className={`min-w-0 rounded-2xl border border-l-4 border-l-[#064E3B] p-5 shadow-[0_2px_8px_rgba(15,35,50,0.05)] ${variantClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#10233F] sm:text-[1.75rem]">
            {value}
          </p>
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${accentClass}`}>
          {icon}
        </span>
      </div>
      {subtext && <p className="mt-3 text-xs leading-5 text-[#64748B]">{subtext}</p>}
    </div>);
}

export function LoadingState({ label = 'Loading records…' }) {
    return <UiLoadingState label={label} />;
}

export function EmptyState({ icon, title, description, action, }) {
    const Icon = icon?.type ? icon.type : undefined;
    // Support both element icon (<Icon />) and component icon usage.
    if (Icon && typeof Icon === 'function') {
      return <UiEmptyState icon={Icon} title={title} description={description} action={action} />;
    }
    return (<div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D7E5DE] bg-white px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF5EF] text-[#064E3B] ring-1 ring-[#D7EAE1]">
        {icon}
      </span>
      <h3 className="mt-4 text-base font-bold text-[#10233F]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-[#64748B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>);
}

export function ErrorAlert({ message }) {
    return <UiAlert type="error">{message}</UiAlert>;
}

export function SuccessBanner({ message, onDismiss, }) {
    return <UiAlert type="success" onDismiss={onDismiss}>{message}</UiAlert>;
}

export function Modal({ open, title, subtitle, onClose, children, maxWidth = 'max-w-lg', }) {
    const size = maxWidth.includes('4xl') || maxWidth.includes('5xl') ? 'xl' : maxWidth.includes('3xl') ? 'lg' : maxWidth.includes('2xl') ? 'lg' : maxWidth.includes('md') ? 'sm' : 'md';
    return (<UiModal open={open} title={title} description={subtitle} onClose={onClose} size={size}>
      {children}
    </UiModal>);
}

export function ConfirmDialog({ open, title, description, confirmLabel, variant = 'primary', loading = false, error, onConfirm, onCancel, }) {
    return (<UiModal open={open} title={title} description={description} onClose={loading ? () => {} : onCancel} closeDisabled={loading} size="sm" footer={<>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </>}>
      {error ? <UiAlert type="error">{error}</UiAlert> : null}
    </UiModal>);
}

export function PaginationControls({ pagination, onPageChange, }) {
    if (!pagination || pagination.totalPages <= 1)
        return null;
    return (<div className="flex flex-col gap-3 border-t border-[#EAF0EE] px-5 py-3.5 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between">
      <span>
        Showing page <strong className="text-[#10233F]">{pagination.page}</strong> of{' '}
        <strong className="text-[#10233F]">{pagination.totalPages}</strong> (
        {pagination.total} total)
      </span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-[#D6E2DB] bg-white px-3 py-1.5 font-semibold text-[#10233F] transition hover:bg-[#F4FAF7] disabled:cursor-not-allowed disabled:opacity-50">
          <ChevronLeft className="h-3.5 w-3.5"/>
          Previous
        </button>
        <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => onPageChange(pagination.page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-[#D6E2DB] bg-white px-3 py-1.5 font-semibold text-[#10233F] transition hover:bg-[#F4FAF7] disabled:cursor-not-allowed disabled:opacity-50">
          Next
          <ChevronRight className="h-3.5 w-3.5"/>
        </button>
      </div>
    </div>);
}
