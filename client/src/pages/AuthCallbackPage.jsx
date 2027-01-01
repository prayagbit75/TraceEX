import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const getCallbackError = (searchParams, hashParams) => {
  const err = searchParams.get('error') || hashParams.get('error');
  const desc =
    searchParams.get('error_description') || hashParams.get('error_description');
  if (!err && !desc) return null;
  return desc ? desc.replace(/\+/g, ' ') : err;
};

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { setSession, setUser } = useAuth();
  const handledRef = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Guard against React StrictMode double-invoking single-use PKCE code exchange
    if (handledRef.current) return;
    handledRef.current = true;

    const finalizeSession = async (session) => {
      setSession(session, session.user);

      let profile = null;
      try {
        const { data } = await api.get('/profile/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`
          }
        });
        profile = data?.data?.profile || null;
      } catch (err) {
        const status = err?.response?.status;
        const message = getApiError(err, err?.message || 'Could not load profile.');
        setError(`Profile fetch failed${status ? ` (${status})` : ''}: ${message}`);
        return;
      }

      const fullName =
        profile?.full_name?.trim() ||
        session.user?.user_metadata?.full_name?.trim() ||
        session.user?.user_metadata?.name?.trim() ||
        '';

      setUser({
        id: profile?.id || session.user?.id,
        email: profile?.email || session.user?.email,
        full_name: fullName || null,
        avatar_url: profile?.avatar_url || session.user?.user_metadata?.avatar_url || null,
        provider: session.user?.app_metadata?.provider || 'google'
      });

      const returnTo = sessionStorage.getItem('traceex_return_to') || '/';
      sessionStorage.removeItem('traceex_return_to');

      if (!fullName) {
        navigate('/auth?step=complete-profile', { replace: true, state: { from: returnTo } });
      } else {
        navigate(returnTo, { replace: true });
      }
    };

    const run = async () => {
      const currentUrl = window.location.href;
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      const oauthError = getCallbackError(searchParams, hashParams);
      if (oauthError) {
        window.history.replaceState(null, '', window.location.pathname);
        setError(`OAuth error: ${oauthError}`);
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        setError(
          'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in client/.env. Add them and restart the frontend dev server.'
        );
        return;
      }

      const code = searchParams.get('code');
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token') || '';

      try {
        let session = null;

        // First await getSession() so detectSessionInUrl:true completes any automatic PKCE exchange
        // before manually calling exchangeCodeForSession (avoids double-using the single-use code).
        const { data: initialData } = await supabase.auth.getSession();

        if (initialData?.session) {
          session = initialData.session;
        } else if (code) {
          const { data, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(currentUrl);

          if (exchangeError || !data?.session) {
            throw new Error(exchangeError?.message || 'Failed to exchange OAuth code.');
          }
          session = data.session;
        } else if (accessToken) {
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });

          if (sessionError || !data?.session) {
            throw new Error(
              sessionError?.message || 'Failed to establish session from callback token.'
            );
          }
          session = data.session;
        }

        window.history.replaceState(null, '', window.location.pathname);

        if (!session) {
          setError('No authentication code or token found in callback URL.');
          return;
        }

        await finalizeSession(session);
      } catch (err) {
        window.history.replaceState(null, '', window.location.pathname);
        setError(err?.message || 'Google sign-in verification failed.');
      }
    };

    run();
  }, [navigate, setSession, setUser]);

  return (
    <div className="max-w-md mx-auto py-20 text-center">
      {error ? (
        <div className="space-y-4 p-5 rounded-xl border border-rose-500/20 bg-rose-500/10">
          <p className="text-sm text-rose-600 dark:text-rose-400 break-words">{error}</p>
          <Link
            to="/auth"
            className="inline-block text-sm text-stone-900 dark:text-stone-100 underline underline-offset-4"
          >
            Back to Sign in
          </Link>
        </div>
      ) : (
        <p className="text-sm text-stone-500 dark:text-zinc-400">Completing sign-in…</p>
      )}
    </div>
  );
}
