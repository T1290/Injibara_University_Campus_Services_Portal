import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { isSupportedRole, resolveActiveRole } from '@/utils/roleRouting';

export function RoleSelectionPage() {
  const { user, selectRole } = useAuth();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/login" replace />;

  const supportedRoles = (user.roles ?? []).filter((role) =>
    isSupportedRole(role.code),
  );

  if (supportedRoles.length === 0) {
    return <Navigate to="/unauthorized" replace />;
  }
  if (supportedRoles.length === 1) {
    return <Navigate to="/workspace" replace />;
  }

  const choose = (roleCode) => {
    selectRole(roleCode);
    navigate('/workspace', { replace: true });
  };

  const currentRole = resolveActiveRole(user, null);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f8f6] px-4 py-10">
      <section className="surface-card inu-notif-enter w-full max-w-2xl rounded-3xl border border-[#e0ebe5] bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#064E3B]">
            INU CampServe
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e9dd] bg-[#eef6f1] px-3 py-1 text-xs font-semibold text-[#1b4636]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0b533b]" aria-hidden="true" />
            Multi-role account
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#0f233a]">
          Choose your workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#4b5e6f]">
          Your account has more than one assigned role. Select the workspace you want to
          use for this session. This is a workspace preference only - backend
          authorization remains authoritative.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {supportedRoles.map((role) => {
            const isCurrent = role.code === currentRole;
            return (
              <button
                key={role.code}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => choose(role.code)}
                className={`surface-card-interactive btn-press group flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b533b] focus-visible:ring-offset-2 ${
                  isCurrent
                    ? 'border-[#064E3B] bg-[#eef6f1]'
                    : 'border-[#dce5e0] bg-white hover:border-[#064E3B]/60 hover:bg-[#f4f9f6]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="block font-semibold text-[#0f233a]">
                      {role.name}
                    </span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2 py-0.5 text-[11px] font-semibold text-white">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Active
                      </span>
                    )}
                  </div>
                  <span className="mt-1 block font-mono text-xs text-[#5d7080]">
                    {role.code}
                  </span>
                </div>
                <ArrowRight
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-5 text-[#5d7080]">
          The available roles above come from your authenticated university account.
          Selecting one changes the frontend workspace only; backend authorization remains
          authoritative.
        </p>
      </section>
    </main>
  );
}