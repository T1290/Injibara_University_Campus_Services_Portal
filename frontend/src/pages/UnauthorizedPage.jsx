import { Link } from 'react-router-dom';
export function UnauthorizedPage() {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-4"><section className="max-w-md rounded-2xl bg-white p-8 text-center shadow"><h1 className="text-2xl font-bold text-slate-900">Access denied</h1><p className="mt-3 text-sm leading-6 text-slate-600">Your authenticated account does not have permission to access this page.</p><Link to="/" className="mt-6 inline-block rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Return to your workspace</Link></section></main>;
}
