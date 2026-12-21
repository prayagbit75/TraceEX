const { createClient } = require('@supabase/supabase-js');
const AppError = require('../utils/AppError');

const AUTH_OPTIONS = {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
};

const getRequiredEnv = (name) => {
    const value = process.env[name];
    if (!value) {
        throw new AppError(`Server configuration error: missing ${name}`, 500);
    }
    return value;
};

// Anon-key client factory: create a fresh isolated client per request
const createSupabaseClient = (authOverrides = {}) => {
    const url = getRequiredEnv('SUPABASE_URL');
    const anonKey = getRequiredEnv('SUPABASE_ANON_KEY');

    return createClient(url, anonKey, {
        auth: {
            ...AUTH_OPTIONS,
            ...authOverrides
        }
    });
};

let adminClient = null;

// Service-role client: use ONLY where the backend must bypass RLS or call Auth Admin APIs
const getSupabaseAdmin = () => {
    if (!adminClient) {
        const url = getRequiredEnv('SUPABASE_URL');
        const serviceRoleKey = getRequiredEnv('SUPABASE_SERVICE_ROLE_KEY');

        adminClient = createClient(url, serviceRoleKey, { auth: AUTH_OPTIONS });
    }
    return adminClient;
};

module.exports = {
    createSupabaseClient,
    getSupabaseAdmin
};
