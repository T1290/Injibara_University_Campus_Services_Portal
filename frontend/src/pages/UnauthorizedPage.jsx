import { ShieldAlert } from 'lucide-react';
import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import { useAuth } from '@/contexts/useAuth';
import { getWorkspacePath } from '@/utils/roleRouting';

export function UnauthorizedPage() {
  const { user, activeRole } = useAuth();
  const resolvedPath = getWorkspacePath(user, activeRole);
  const hasWorkspace = resolvedPath !== '/unauthorized';
  const destination = hasWorkspace ? resolvedPath : '/';

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <section className="surface-card inu-notif-enter w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-panel">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-200/70">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#064E3B]">
          INU CampServe
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#10233F]">
          Access denied
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#64748B]">
          Your authenticated account does not have permission to access this page.
        </p>
        <BackToWorkspaceButton
          label={hasWorkspace ? 'Return to your workspace' : 'Return to home'}
          to={destination}
          className="btn-press mt-6"
        />
      </section>
    </main>
  );
}