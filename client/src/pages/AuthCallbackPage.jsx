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
      // Save session into the shared AuthProvider state (same as email login)
      setSession(session, session.user);

      let profile = null;
      try {
        const { data } = await api.get('/profile/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`
          }
        });
        console.log('[AuthCallback] GET /api/profile/me OK', {
          email: data?.data?.profile?.email || null,
          hasFullName: Boolean(data?.data?.profile?.full_name)
        });
        profile = data?.data?.profile || null;
      } catch (err) {
        const status = err?.response?.status;
        const message = getApiError(err, err?.message || 'Could not load profile.');
        console.log('[AuthCallback] GET /api/profile/me FAILED', { status, message });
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

      if (!fullName) {
        navigate('/auth?step=complete-profile', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    };

    const run = async () => {
      const currentUrl = window.location.href;
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      console.log('[AuthCallback] mounted', {
        href: currentUrl,
        hasCode: searchParams.has('code'),
        hasAccessTokenHash: hashParams.has('access_token'),
        hasError: searchParams.has('error') || hashParams.has('error')
      });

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

        if (code) {
          const { data, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(currentUrl);

          console.log('[AuthCallback] exchangeCodeForSession()', {
            hasSession: Boolean(data?.session),
            email: data?.session?.user?.email || null,
            error: exchangeError?.message || null
          });

          if (data?.session) {
            session = data.session;
          } else {
            // Fallback in case detectSessionInUrl:true already exchanged the single-use code
            const { data: fallbackData, error: fallbackError } =
              await supabase.auth.getSession();
            console.log('[AuthCallback] fallback getSession()', {
              hasSession: Boolean(fallbackData?.session),
              email: fallbackData?.session?.user?.email || null,
              error: fallbackError?.message || null
            });

            if (fallbackData?.session) {
              session = fallbackData.session;
            } else {
              throw new Error(exchangeError?.message || 'Failed to exchange OAuth code.');
            }
          }
        } else if (accessToken) {
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });

          console.log('[AuthCallback] setSession()', {
            hasSession: Boolean(data?.session),
            email: data?.session?.user?.email || null,
            error: sessionError?.message || null
          });

          if (sessionError || !data?.session) {
            throw new Error(
              sessionError?.message || 'Failed to establish session from callback token.'
            );
          }
          session = data.session;
        } else {
          const { data: existingData, error: existingError } =
            await supabase.auth.getSession();
          console.log('[AuthCallback] getSession() (no code/hash)', {
            hasSession: Boolean(existingData?.session),
            email: existingData?.session?.user?.email || null,
            error: existingError?.message || null
          });
          session = existingData?.session || null;
        }

        window.history.replaceState(null, '', window.location.pathname);

        if (!session) {
          setError('No authentication code or token found in callback URL.');
          return;
        }

        await finalizeSession(session);
      } catch (err) {
        console.log('[AuthCallback] error', err?.message || err);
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
