import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { cn } from '@/utils/cn';
import { getWorkspacePath } from '@/utils/roleRouting';

/**
 * Primary forest-green navigation button returning the authenticated user to
 * their active role's workspace dashboard.
 */
export default function BackToWorkspaceButton({
  label = 'Back to Workspace',
  to,
  className,
}) {
  const { user, activeRole } = useAuth();
  const destination = to ?? getWorkspacePath(user, activeRole) ?? '/workspace';

  return (
    <Link
      to={destination}
      className={cn(
        'group inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#043F30]/30 bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#043F30] active:translate-y-px active:bg-[#032B21] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none',
        className,
      )}
    >
      <ArrowLeft
        className="h-4 w-4 shrink-0 text-[#EAB308] transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
        aria-hidden="true"
      />
      <span>{label}</span>
    </Link>
  );
}
