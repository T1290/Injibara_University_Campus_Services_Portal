import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '@/services/api';
const schema = z.object({
    email: z.string().trim().email('Enter a valid email address'),
    code: z.string().trim().regex(/^\d{6,12}$/, 'The reset code must contain 6 to 12 digits'),
    newPassword: z.string().min(8, 'Use at least 8 characters').max(72, 'Password is too long').regex(/[A-Za-z]/, 'Include at least one letter').regex(/[0-9]/, 'Include at least one number'),
});
export function PasswordResetPage() {
    const navigate = useNavigate();
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
    const onSubmit = handleSubmit(async (values) => {
        setError('');
        setMessage('');
        try {
            const response = await api.post('/auth/password-reset/complete', values);
            setMessage(response.data.data.message);
            window.setTimeout(() => navigate('/login', { replace: true }), 1800);
        }
        catch (reason) {
            setError(getApiErrorMessage(reason));
        }
    });
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10"><section className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-8 shadow-xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">INU CampServe</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Complete password reset</h1><p className="mt-2 text-sm leading-6 text-slate-600">Enter the one-time reset code issued by an authorized university administrator.</p>
    <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
      <div><label htmlFor="reset-email" className="mb-1.5 block text-sm font-semibold">University email</label><input id="reset-email" type="email" {...register('email')} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"/>{errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}</div>
      <div><label htmlFor="reset-code" className="mb-1.5 block text-sm font-semibold">One-time reset code</label><input id="reset-code" inputMode="numeric" autoComplete="one-time-code" {...register('code')} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"/>{errors.code && <p className="mt-1 text-xs text-red-600">{errors.code.message}</p>}</div>
      <div><label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">New password</label><input id="new-password" type="password" autoComplete="new-password" {...register('newPassword')} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"/>{errors.newPassword && <p className="mt-1 text-xs text-red-600">{errors.newPassword.message}</p>}</div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      <button disabled={isSubmitting} className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60">{isSubmitting ? 'Submitting…' : 'Reset password'}</button>
    </form><Link to="/login" className="mt-6 block text-center text-sm font-semibold text-emerald-800 hover:underline">Return to sign in</Link>
  </section></main>;
}
