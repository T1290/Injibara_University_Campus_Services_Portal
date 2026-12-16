import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { isSupportedRole, resolveActiveRole } from '@/utils/roleRouting';

export function RoleSelectionPage() {
  const { user, selectRole } = useAuth();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/login" replace />;

  const supportedRoles = (user.roles ?? []).filter((role) => isSupportedRole(role.code));

  if (supportedRoles.length === 0) return <Navigate to="/unauthorized" replace />;
  if (supportedRoles.length === 1) return <Navigate to="/workspace" replace />;

  const choose = (role) => {
    selectRole(role);
    navigate('/workspace', { replace: true });
  };

  const currentRole = resolveActiveRole(user, null);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-2xl rounded-3xl border border-slate-100 bg-white p-8 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">INU CampServe</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Choose your workspace</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Your account has more than one assigned role. Select the workspace you want to use for this
          session. This is a workspace preference only - backend authorization remains authoritative.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {supportedRoles.map((role) => (
            <button
              key={role.code}
              type="button"
              onClick={() => choose(role.code)}
              className={`rounded-xl border p-4 text-left transition hover:border-emerald-700 hover:bg-emerald-50 ${
                role.code === currentRole ? 'border-emerald-700 bg-emerald-50' : 'border-slate-200'
              }`}
            >
              <span className="block font-semibold text-slate-900">{role.name}</span>
              <span className="mt-1 block text-xs text-slate-500">{role.code}</span>
            </button>
          ))}
        </div>

        <p className="mt-6 text-xs leading-5 text-slate-500">
          The available roles above come from your authenticated university account. Selecting one
          changes the frontend workspace only; backend authorization remains authoritative.
        </p>
      </section>
    </main>
  );
}
