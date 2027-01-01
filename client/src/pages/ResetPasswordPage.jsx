import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useResettableLoading from '../hooks/useResettableLoading';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const getUrlError = (searchParams, hashParams) => {
  const code = searchParams.get('error_code') || hashParams.get('error_code') || '';
  const err = searchParams.get('error') || hashParams.get('error') || '';
  const desc =
    searchParams.get('error_description') || hashParams.get('error_description') || '';

  if (!code && !err && !desc) return null;
  if (
    code === 'otp_expired' ||
    /expired|invalid|already been used/i.test(desc)
  ) {
    return 'This password reset link has expired or has already been used. Please request a new reset link.';
  }
  return desc ? desc.replace(/\+/g, ' ') : err || 'Invalid password reset link.';
};

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const handledRef = useRef(false);

  const [recoveryToken, setRecoveryToken] = useState('');
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useResettableLoading(location.key);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const resolveRecoveryToken = async () => {
      const currentUrl = window.location.href;
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      const urlError = getUrlError(searchParams, hashParams);
      if (urlError) {
        window.history.replaceState(null, '', window.location.pathname);
        setError(urlError);
        setChecking(false);
        return;
      }

      const code = searchParams.get('code');
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token') || '';

      try {
        let token = null;

        if (isSupabaseConfigured && supabase) {
          // Await getSession() first so detectSessionInUrl:true finishes automatic PKCE exchange cleanly
          const { data: initialData } = await supabase.auth.getSession();
          if (initialData?.session?.access_token && (code || accessToken)) {
            token = initialData.session.access_token;
          } else if (code) {
            const { data, error: exchangeError } =
              await supabase.auth.exchangeCodeForSession(currentUrl);
            if (exchangeError || !data?.session?.access_token) {
              throw new Error(
                'This password reset link has expired or has already been used. Please request a new reset link.'
              );
            }
            token = data.session.access_token;
          } else if (accessToken) {
            const { data, error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken
            });
            if (sessionError || !data?.session?.access_token) {
              throw new Error(
                'This password reset link has expired or is invalid. Please request a new reset link.'
              );
            }
            token = data.session.access_token;
          } else if (initialData?.session?.access_token) {
            token = initialData.session.access_token;
          }
        } else if (accessToken) {
          token = accessToken;
        }

        window.history.replaceState(null, '', window.location.pathname);

        if (!token) {
          setError(
            'Invalid or missing password reset link. Please request a new reset link from Sign in.'
          );
        } else {
          setRecoveryToken(token);
        }
      } catch (err) {
        window.history.replaceState(null, '', window.location.pathname);
        setError(
          err?.message ||
            'This password reset link has expired or has already been used. Please request a new reset link.'
        );
      } finally {
        setChecking(false);
      }
    };

    resolveRecoveryToken();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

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
      await logout();
      setTimeout(() => navigate('/auth', { replace: true }), 1800);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        setRecoveryToken('');
        setError(
          'This password reset link has expired or has already been used. Please request a new reset link.'
        );
      } else {
        setError(getApiError(err, 'Could not reset password.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-canvas-dark text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-stone-500 disabled:opacity-50';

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
        {checking ? (
          <p className="text-sm text-center text-stone-500 dark:text-zinc-400 py-4">
            Verifying reset link…
          </p>
        ) : success ? (
          <div className="text-center space-y-3 py-2">
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Password updated. Sign in with your new password…
            </p>
            <Link to="/auth" className="text-xs underline underline-offset-4">
              Go to Sign in
            </Link>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 space-y-2">
                <p>{error}</p>
                {!recoveryToken && (
                  <Link
                    to="/auth"
                    className="inline-block underline underline-offset-4 font-medium"
                  >
                    Request a new reset link
                  </Link>
                )}
              </div>
            )}

            {recoveryToken && (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="New password (min 8 characters)"
                  className={inputClass}
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-10 rounded-lg bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 text-sm font-medium disabled:opacity-50 transition-colors"
                >
                  {busy ? 'Updating…' : 'Update password'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
