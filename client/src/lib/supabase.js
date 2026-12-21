import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseUrl = rawSupabaseUrl.replace(/\/+$/, '');
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

// Temporary debug log (safe: prints only defined flags + first 8 chars)
console.log('[supabase] init', {
  href: typeof window !== 'undefined' ? window.location.href : 'ssr',
  hasUrl: Boolean(supabaseUrl),
  urlPrefix: supabaseUrl ? supabaseUrl.slice(0, 8) : null,
  urlLen: supabaseUrl.length,
  hasAnonKey: Boolean(supabaseAnonKey),
  anonKeyPrefix: supabaseAnonKey ? supabaseAnonKey.slice(0, 8) : null
});

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;
