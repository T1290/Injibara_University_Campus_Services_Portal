import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import { useAuth } from '@/contexts/useAuth';
import { getWorkspacePath } from '@/utils/roleRouting';

export function UnauthorizedPage() {
  const { user, activeRole } = useAuth();
  const resolvedPath = getWorkspacePath(user, activeRole);
  const destination = resolvedPath === '/unauthorized' ? '/' : resolvedPath;

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4">
      <section className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-panel">
        <h1 className="text-2xl font-bold text-[#10233F]">Access denied</h1>
        <p className="mt-3 text-sm leading-6 text-[#64748B]">
          Your authenticated account does not have permission to access this page.
        </p>
        <BackToWorkspaceButton
          label="Return to your workspace"
          to={destination}
          className="mt-6"
        />
      </section>
    </main>
  );
}
