import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useResettableLoading from '../hooks/useResettableLoading';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { OTP_LENGTH } from '../utils/constants';

const RETURN_TO_KEY = 'traceex_return_to';

export default function AuthPage() {
  const { isAuthenticated, setSession, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = location.state?.from || '/';
  const requestedStep = searchParams.get('step');
  const requestedMode = searchParams.get('mode');

  // Modes: 'login' | 'register' | 'login-otp' | 'verify-otp' | 'complete-profile' | 'forgot'
  const [mode, setMode] = useState(
    requestedStep === 'complete-profile'
      ? 'complete-profile'
      : requestedMode === 'register'
        ? 'register'
        : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useResettableLoading(`${location.key}:${mode}:${requestedStep || ''}:${requestedMode || ''}`);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const lastAutoSubmittedRef = useRef('');

  useEffect(() => {
    if (requestedStep === 'complete-profile') {
      setMode('complete-profile');
    } else if (requestedMode === 'register') {
      setMode('register');
    }
  }, [requestedStep, requestedMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Only redirect authenticated users when not finishing OTP / OAuth profile setup
  if (isAuthenticated && mode !== 'complete-profile') {
    return <Navigate to={redirectTo} replace />;
  }

  const resetFeedback = () => {
    setError('');
    setNotice('');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    resetFeedback();
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    resetFeedback();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      setSession(data?.data?.session, data?.data?.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Invalid email or password.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e, isExistingLogin = false) => {
    e.preventDefault();
    resetFeedback();
    setBusy(true);
    try {
      const endpoint = isExistingLogin ? '/auth/login-otp' : '/auth/register';
      const { data } = await api.post(endpoint, { email: email.trim() });
      setNotice(data?.message || `Check your email for an ${OTP_LENGTH}-digit OTP.`);
      setOtp('');
      lastAutoSubmittedRef.current = '';
      setResendCooldown(60);
      setMode('verify-otp');
    } catch (err) {
      setError(getApiError(err, 'Could not send OTP.'));
    } finally {
      setBusy(false);
    }
  };

  const submitVerifyOtp = useCallback(
    async (rawCode) => {
      const cleaned = rawCode.replace(/\D/g, '').trim().slice(0, OTP_LENGTH);
      if (cleaned.length !== OTP_LENGTH) {
        setError(`OTP must be an ${OTP_LENGTH}-digit code.`);
        return;
      }

      resetFeedback();
      setBusy(true);
      try {
        const { data } = await api.post('/auth/verify-otp', {
          email: email.trim(),
          otp: cleaned
        });
        const payload = data?.data;
        setSession(payload?.session, payload?.user);

        if (payload?.needsProfileCompletion) {
          setNotice('Email verified. Set your name and password to finish setup.');
          setMode('complete-profile');
        } else {
          navigate(redirectTo, { replace: true });
        }
      } catch (err) {
        setError(getApiError(err, 'Invalid or expired OTP.'));
      } finally {
        setBusy(false);
      }
    },
    [email, navigate, redirectTo, setSession]
  );

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    await submitVerifyOtp(otp);
  };

  const updateOtpValue = (raw) => {
    const cleaned = raw.trim().replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(cleaned);
    if (cleaned.length < OTP_LENGTH) {
      lastAutoSubmittedRef.current = '';
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    e.preventDefault();
    updateOtpValue(pasted);
  };

  useEffect(() => {
    if (
      mode === 'verify-otp' &&
      otp.length === OTP_LENGTH &&
      !busy &&
      lastAutoSubmittedRef.current !== otp
    ) {
      lastAutoSubmittedRef.current = otp;
      submitVerifyOtp(otp);
    }
  }, [mode, otp, busy, submitVerifyOtp]);

  const handleResendOtp = async () => {
    resetFeedback();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/resend-otp', { email: email.trim() });
      setNotice(data?.message || 'OTP resent.');
      setOtp('');
      lastAutoSubmittedRef.current = '';
      setResendCooldown(60);
    } catch (err) {
      setError(getApiError(err, 'Could not resend OTP.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteProfile = async (e) => {
    e.preventDefault();
    resetFeedback();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/complete-profile', {
        full_name: fullName.trim(),
        password: newPassword
      });
      if (data?.data?.user) {
        setUser(data.data.user);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Could not complete profile.'));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    resetFeedback();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setNotice(data?.message || 'If an account exists, a reset link has been sent.');
    } catch (err) {
      setError(getApiError(err, 'Could not request password reset.'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    resetFeedback();
    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in client/.env. Add them and restart the frontend dev server.'
      );
      return;
    }

    setBusy(true);
    try {
      // Preserve intended destination across the Google OAuth round-trip
      if (redirectTo && redirectTo !== '/') {
        sessionStorage.setItem(RETURN_TO_KEY, redirectTo);
      } else {
        sessionStorage.removeItem(RETURN_TO_KEY);
      }

      // Initiate PKCE OAuth from the browser so the code_verifier is stored locally
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          skipBrowserRedirect: true
        }
      });
      if (oauthError || !data?.url) {
        throw oauthError || new Error('Could not start Google sign-in.');
      }

      // Reset loading before leaving the page so Back/bfcache never shows a stuck button
      setBusy(false);
      window.location.href = data.url;
    } catch (err) {
      setError(err?.message || 'Could not start Google sign-in.');
      setBusy(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-canvas-dark text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-stone-400 dark:focus:border-zinc-500 transition-colors';
  const primaryBtn =
    'w-full h-10 rounded-lg bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 text-sm font-medium disabled:opacity-50 transition-colors';

  const titles = {
    login: { heading: 'Welcome back', sub: 'Sign in to write, bookmark, and manage your posts.' },
    register: { heading: 'Create an account', sub: `Enter your email to receive an ${OTP_LENGTH}-digit verification code.` },
    'login-otp': { heading: 'Sign in with OTP', sub: `Receive a one-time ${OTP_LENGTH}-digit code in your inbox.` },
    'verify-otp': { heading: 'Verify your email', sub: `Enter the ${OTP_LENGTH}-digit code sent to ${email}.` },
    'complete-profile': { heading: 'Finish your profile', sub: 'Set your display name and password.' },
    forgot: { heading: 'Reset password', sub: 'We will email you a link to set a new password.' }
  };

  return (
    <div className="max-w-sm mx-auto py-8 sm:py-12">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
          {titles[mode].heading}
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-zinc-400">{titles[mode].sub}</p>
      </div>

      <div className="p-6 rounded-2xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark space-y-4">
        {error && (
          <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-400">
            {notice}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handlePasswordLogin} className="space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className={inputClass}
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={inputClass}
            />
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => switchMode('login-otp')}
                className="text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100"
              >
                Use {OTP_LENGTH}-digit OTP instead
              </button>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100"
              >
                Forgot password?
              </button>
            </div>
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={(e) => handleSendOtp(e, false)} className="space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className={inputClass}
            />
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Sending code…' : `Send ${OTP_LENGTH}-digit OTP`}
            </button>
          </form>
        )}

        {mode === 'login-otp' && (
          <form onSubmit={(e) => handleSendOtp(e, true)} className="space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className={inputClass}
            />
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Sending code…' : 'Send login OTP'}
            </button>
          </form>
        )}

        {mode === 'verify-otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-3.5">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern={`\\d{${OTP_LENGTH}}`}
              maxLength={OTP_LENGTH}
              required
              value={otp}
              onChange={(e) => updateOtpValue(e.target.value)}
              onPaste={handleOtpPaste}
              placeholder={'0'.repeat(OTP_LENGTH)}
              className={`${inputClass} text-center font-mono text-lg tracking-[0.28em]`}
            />
            <button type="submit" disabled={busy || otp.length !== OTP_LENGTH} className={primaryBtn}>
              {busy ? 'Verifying…' : 'Verify code'}
            </button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={busy || resendCooldown > 0}
                onClick={handleResendOtp}
                className="text-stone-700 hover:underline dark:text-zinc-300 disabled:opacity-50 disabled:no-underline"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {mode === 'complete-profile' && (
          <form onSubmit={handleCompleteProfile} className="space-y-3.5">
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className={inputClass}
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              className={inputClass}
            />
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Saving…' : 'Complete setup'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className={inputClass}
            />
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Sending link…' : 'Send reset link'}
            </button>
          </form>
        )}

        {(mode === 'login' || mode === 'register' || mode === 'login-otp') && (
          <>
            <div className="relative py-1">
              <div className="border-t border-line-light dark:border-line-dark" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 bg-surface-light dark:bg-surface-dark text-[11px] text-stone-400 dark:text-zinc-500 uppercase tracking-wider">
                or
              </span>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full h-10 rounded-lg border border-line-light dark:border-line-dark bg-transparent hover:bg-subtle-light dark:hover:bg-subtle-dark text-sm font-medium text-stone-800 dark:text-stone-100 flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.8 3.1-4.4 3.1-7.6Z"
                />
                <path
                  fill="currentColor"
                  d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.6c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.7A10 10 0 0 0 12 22Z"
                />
                <path
                  fill="currentColor"
                  d="M6.3 13.8a6 6 0 0 1 0-3.6V7.5H3a10 10 0 0 0 0 9l3.3-2.7Z"
                />
                <path
                  fill="currentColor"
                  d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.9 9.9 0 0 0 12 2a10 10 0 0 0-9 5.5l3.3 2.7C7.1 7.8 9.3 6 12 6Z"
                />
              </svg>
              Continue with Google
            </button>
          </>
        )}
      </div>

      {mode !== 'complete-profile' && (
        <p className="mt-5 text-center text-xs text-stone-500 dark:text-zinc-400">
          {mode === 'register' ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-stone-900 dark:text-stone-100 underline underline-offset-4"
              >
                Sign in
              </button>
            </>
          ) : (
            <>
              New to TraceEX?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-stone-900 dark:text-stone-100 underline underline-offset-4"
              >
                Create an account
              </button>
              {(mode === 'forgot' || mode === 'login-otp') && (
                <>
                  {' '}·{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-stone-900 dark:text-stone-100 underline underline-offset-4"
                  >
                    Password login
                  </button>
                </>
              )}
            </>
          )}
        </p>
      )}
    </div>
  );
}
