const { createSupabaseClient, getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');
const { getPrimaryClientUrl } = require('../utils/clientUrl');
const { OTP_LENGTH } = require('../utils/constants');
const { hasPasswordProvider } = require('../utils/authHelpers');

const formatUser = (user) => ({
    id: user.id,
    email: user.email,
    full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
    avatar_url: user.user_metadata?.avatar_url || null,
    email_confirmed_at: user.email_confirmed_at || null,
    provider: user.app_metadata?.provider || 'email',
    providers: Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : [],
    has_password: hasPasswordProvider(user),
    created_at: user.created_at || null
});

const getClientBaseUrl = () => getPrimaryClientUrl();

const OTP_TIMEOUT_MS = 15000;

const withTimeout = async (promise, ms) => {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const err = new Error('OTP email request timed out. Check Supabase SMTP settings.');
            err.status = 504;
            reject(err);
        }, ms);
    });
    try {
        return await Promise.race([promise, timeoutPromise]);
    } finally {
        clearTimeout(timer);
    }
};

const handleOtpError = (res, error) => {
    const msg = error?.message || 'Could not send OTP.';
    const status = error?.status || 400;

    if (status === 429 || /rate limit|too many requests|after \d+ seconds/i.test(msg)) {
        return sendError(res, 429, `Rate limited by auth provider: ${msg}`);
    }
    if (
        status === 504 ||
        status === 502 ||
        status === 503 ||
        /timeout|timed out|\bHTTP 50[234]\b/i.test(msg)
    ) {
        return sendError(
            res,
            504,
            `Email service timed out (${msg}). Check custom SMTP settings in Supabase Auth -> Emails -> SMTP Settings.`
        );
    }
    if (/error sending|smtp|email/i.test(msg) && status >= 500) {
        return sendError(res, 502, `Email delivery failed: ${msg}`);
    }
    if (/database error saving new user/i.test(msg)) {
        return sendError(
            res,
            500,
            'Database error saving new user. Check the public.handle_new_user trigger in Supabase.'
        );
    }

    return sendError(res, status >= 400 && status < 600 ? status : 400, msg);
};

exports.register = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        let result;
        try {
            result = await withTimeout(
                supabase.auth.signInWithOtp({
                    email,
                    options: {
                        shouldCreateUser: true
                    }
                }),
                OTP_TIMEOUT_MS
            );
        } catch (timeoutErr) {
            return handleOtpError(res, timeoutErr);
        }

        if (result.error) {
            console.error('OTP register error:', result.error.status, result.error.message);
            return handleOtpError(res, result.error);
        }

        return sendSuccess(
            res,
            200,
            `If the email is valid, an ${OTP_LENGTH}-digit OTP has been sent.`,
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.loginOtp = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        let result;
        try {
            result = await withTimeout(
                supabase.auth.signInWithOtp({
                    email,
                    options: {
                        shouldCreateUser: false
                    }
                }),
                OTP_TIMEOUT_MS
            );
        } catch (timeoutErr) {
            return handleOtpError(res, timeoutErr);
        }

        const { error } = result;
        if (error) {
            // Avoid leaking whether an email is registered
            const isMissingUser =
                error.status === 422 ||
                /signups not allowed|user not found/i.test(error.message);
            if (!isMissingUser) {
                console.error('OTP login error:', error.status, error.message);
                return handleOtpError(res, error);
            }
        }

        return sendSuccess(
            res,
            200,
            `If an account exists for this email, an ${OTP_LENGTH}-digit OTP has been sent.`,
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.verifyOTP = async (req, res, next) => {
    try {
        const { email, otp } = req.body;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.verifyOtp({
            email,
            token: otp,
            type: 'email'
        });

        if (error || !data?.user || !data?.session) {
            return sendError(res, 400, 'OTP verification failed. Check your code and try again.');
        }

        const formattedUser = formatUser(data.user);

        return sendSuccess(res, 200, 'OTP verified successfully.', {
            user: formattedUser,
            session: data.session,
            needsProfileCompletion: !formattedUser.full_name
        });
    } catch (err) {
        return next(err);
    }
};

exports.resendOTP = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        let result;
        try {
            result = await withTimeout(
                supabase.auth.signInWithOtp({
                    email,
                    options: {
                        shouldCreateUser: true
                    }
                }),
                OTP_TIMEOUT_MS
            );
        } catch (timeoutErr) {
            return handleOtpError(res, timeoutErr);
        }

        if (result.error) {
            console.error('OTP resend error:', result.error.status, result.error.message);
            return handleOtpError(res, result.error);
        }

        return sendSuccess(res, 200, 'OTP resent successfully.', { email });
    } catch (err) {
        return next(err);
    }
};

const withEmailProvider = (user) => {
    const existingProviders = Array.isArray(user?.app_metadata?.providers)
        ? user.app_metadata.providers
        : user?.app_metadata?.provider
          ? [user.app_metadata.provider]
          : [];
    return {
        ...user?.app_metadata,
        providers: [...new Set([...existingProviders, 'email'])]
    };
};

exports.completeProfile = async (req, res, next) => {
    try {
        const { full_name, password } = req.body;
        const supabaseAdmin = getSupabaseAdmin();

        // Update via Admin API because persistSession:false has no in-memory session for auth.updateUser()
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password,
            app_metadata: withEmailProvider(req.user),
            user_metadata: {
                ...req.user.user_metadata,
                full_name
            }
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Could not complete profile.');
        }

        // Sync display name into public.profiles so non-anonymous posts show the real name
        const { error: profileError } = await supabaseAdmin
            .from('profiles')
            .update({ full_name })
            .eq('id', req.user.id);

        if (profileError) {
            console.error('Profile name sync warning:', profileError.message);
        }

        return sendSuccess(res, 200, 'Profile completed successfully.', {
            user: formatUser(data.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error || !data?.user || !data?.session) {
            return sendError(res, 401, 'Invalid email or password.');
        }

        return sendSuccess(res, 200, 'Login successful.', {
            user: formatUser(data.user),
            session: data.session
        });
    } catch (err) {
        return next(err);
    }
};

exports.forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        const clientUrl = getClientBaseUrl();

        if (!clientUrl) {
            return sendError(res, 500, 'Server configuration error: missing CLIENT_URL');
        }

        const supabase = createSupabaseClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${clientUrl}/reset-password`
        });

        if (error) {
            console.error('Forgot password error:', error.status, error.message);
        }

        // Always return the exact same generic response to prevent email enumeration
        // (IP-level rate limiting is enforced by otpLimiter on the route).
        return sendSuccess(
            res,
            200,
            'If an account exists for this email, a password reset link has been sent.',
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.resetPassword = async (req, res, next) => {
    try {
        const { password } = req.body;
        const supabaseAdmin = getSupabaseAdmin();

        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password,
            app_metadata: withEmailProvider(req.user)
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Failed to reset password.');
        }

        return sendSuccess(res, 200, 'Password reset successfully.', {
            user: formatUser(data.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!req.user.email) {
            return sendError(res, 400, 'Cannot change password for an account without an email.');
        }

        if (!hasPasswordProvider(req.user)) {
            return sendError(
                res,
                400,
                'This account signs in with Google and does not have a password yet. Use Set Password instead.'
            );
        }

        const supabase = createSupabaseClient();
        const { error: verifyError } = await supabase.auth.signInWithPassword({
            email: req.user.email,
            password: currentPassword
        });

        if (verifyError) {
            return sendError(res, 400, 'Current password is incorrect.');
        }

        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password: newPassword
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Failed to change password.');
        }

        // Password update revokes existing JWTs in Supabase; return a fresh session so the user stays signed in
        const { data: sessionData } = await supabase.auth.signInWithPassword({
            email: req.user.email,
            password: newPassword
        });

        return sendSuccess(res, 200, 'Password changed successfully.', {
            user: formatUser(sessionData?.user || data.user),
            session: sessionData?.session || null
        });
    } catch (err) {
        return next(err);
    }
};

exports.setPassword = async (req, res, next) => {
    try {
        const { newPassword } = req.body;

        if (!req.user.email) {
            return sendError(res, 400, 'Cannot set a password for an account without an email.');
        }

        if (hasPasswordProvider(req.user)) {
            return sendError(
                res,
                400,
                'Your account already has a password. Use Change Password instead.'
            );
        }

        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password: newPassword,
            app_metadata: withEmailProvider(req.user)
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Failed to set password.');
        }

        // Password update revokes existing JWTs in Supabase; return a fresh session so the user stays signed in
        const supabase = createSupabaseClient();
        const { data: sessionData } = await supabase.auth.signInWithPassword({
            email: req.user.email,
            password: newPassword
        });

        return sendSuccess(res, 200, 'Password set successfully. You can now sign in with email and password.', {
            user: formatUser(sessionData?.user || data.user),
            session: sessionData?.session || null
        });
    } catch (err) {
        return next(err);
    }
};

exports.logout = async (req, res, next) => {
    try {
        const scope = req.body?.scope || 'global';
        const supabaseAdmin = getSupabaseAdmin();

        const { error } = await supabaseAdmin.auth.admin.signOut(req.accessToken, scope);

        if (error && error.status !== 401 && error.status !== 404) {
            return sendError(res, 400, error.message);
        }

        return sendSuccess(res, 200, 'Logged out successfully.', { scope });
    } catch (err) {
        return next(err);
    }
};

exports.getMe = async (req, res, next) => {
    try {
        return sendSuccess(res, 200, 'Authenticated user fetched.', {
            user: formatUser(req.user)
        });
    } catch (err) {
        return next(err);
    }
};
