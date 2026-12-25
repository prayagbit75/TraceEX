const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/verifyToken');
const validate = require('../middleware/validate');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiters');
const {
    registerSchema,
    loginOtpSchema,
    resendOtpSchema,
    verifyOtpSchema,
    completeProfileSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    changePasswordSchema,
    setPasswordSchema,
    logoutSchema
} = require('../utils/validators');
const {
    register,
    loginOtp,
    verifyOTP,
    resendOTP,
    completeProfile,
    login,
    forgotPassword,
    resetPassword,
    changePassword,
    setPassword,
    logout,
    getMe
} = require('../controllers/authController');

// Apply general rate limit to all auth endpoints
router.use(authLimiter);

// OTP registration & login flow
router.post('/register', otpLimiter, validate(registerSchema), register);
router.post('/login-otp', otpLimiter, validate(loginOtpSchema), loginOtp);
router.post('/verify-otp', otpLimiter, validate(verifyOtpSchema), verifyOTP);
router.post('/resend-otp', otpLimiter, validate(resendOtpSchema), resendOTP);

// Password login & recovery
router.post('/login', validate(loginSchema), login);
router.post('/forgot-password', otpLimiter, validate(forgotPasswordSchema), forgotPassword);

// Protected routes (Bearer access token required)
router.get('/me', verifyToken, getMe);
router.post('/complete-profile', verifyToken, validate(completeProfileSchema), completeProfile);
router.post('/reset-password', verifyToken, validate(resetPasswordSchema), resetPassword);
router.post('/change-password', verifyToken, validate(changePasswordSchema), changePassword);
router.post('/set-password', verifyToken, validate(setPasswordSchema), setPassword);
router.post('/logout', verifyToken, validate(logoutSchema), logout);

module.exports = router;
