import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiError } from '../api/client';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recoveryToken, setRecoveryToken] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const token = params.get('access_token');
    if (token) {
      setRecoveryToken(token);
      window.history.replaceState(null, '', window.location.pathname);
    } else {
      setError('Invalid or missing password reset token. Please request a new reset link.');
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post(
        '/auth/reset-password',
        { password },
        {
          headers: {
            Authorization: `Bearer ${recoveryToken}`
          }
        }
      );
      setSuccess(true);
      setTimeout(() => navigate('/auth', { replace: true }), 1500);
    } catch (err) {
      setError(getApiError(err, 'Could not reset password.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto py-12">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
          Set a new password
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-zinc-400">
          Choose a strong password for your TraceEX account.
        </p>
      </div>

      <div className="p-6 rounded-2xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark space-y-4">
        {error && (
          <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}
        {success ? (
          <div className="text-center space-y-3 py-2">
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Password updated. Redirecting to sign in…
            </p>
            <Link to="/auth" className="text-xs underline underline-offset-4">
              Go now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <input
              type="password"
              required
              minLength={8}
              disabled={!recoveryToken}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (min 8 characters)"
              className="w-full h-10 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-canvas-dark text-sm focus:outline-none focus:border-stone-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={busy || !recoveryToken}
              className="w-full h-10 rounded-lg bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {busy ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
