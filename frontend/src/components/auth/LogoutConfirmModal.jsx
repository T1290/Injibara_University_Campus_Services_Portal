import { useEffect, useRef } from 'react';
import { Loader2, LogOut, X } from 'lucide-react';

export default function LogoutConfirmModal({
  open,
  busy = false,
  onCancel,
  onConfirm,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10233F]/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        aria-describedby="logout-confirm-description"
        className="w-full max-w-md rounded-2xl border border-[#dfe8e3] bg-white shadow-2xl transition-opacity duration-150 motion-reduce:transition-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#edf6f1] text-[#0b533b]">
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="logout-confirm-title" className="text-lg font-bold text-[#10233F]">
                Confirm Sign Out
              </h2>
              <p id="logout-confirm-description" className="mt-1 text-sm leading-6 text-[#66798a]">
                Are you sure you want to sign out of INU CampServe?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close logout confirmation"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col-reverse gap-2 px-6 py-5 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-10 rounded-xl border border-[#dce5e0] bg-white px-4 py-2 text-sm font-bold text-[#10233F] transition-colors hover:bg-slate-50 disabled:opacity-50 motion-reduce:transition-none"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#08422f] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
}
