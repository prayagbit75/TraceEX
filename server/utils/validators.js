const { z } = require('zod');
const { OTP_LENGTH } = require('./constants');

const OTP_REGEX = new RegExp(`^\\d{${OTP_LENGTH}}$`);

const emailSchema = z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Please provide a valid email address'));

const passwordSchema = z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters long');

const otpSchema = z
    .string({ error: 'OTP is required' })
    .trim()
    .regex(OTP_REGEX, `OTP must be an ${OTP_LENGTH}-digit code`);

const fullNameSchema = z
    .string({ error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters long')
    .max(100, 'Full name must be at most 100 characters long');

const registerSchema = z.object({
    email: emailSchema
});

const loginOtpSchema = z.object({
    email: emailSchema
});

const resendOtpSchema = z.object({
    email: emailSchema
});

const verifyOtpSchema = z.object({
    email: emailSchema,
    otp: otpSchema
});

const completeProfileSchema = z.object({
    full_name: fullNameSchema,
    password: passwordSchema
});

const loginSchema = z.object({
    email: emailSchema,
    password: z.string({ error: 'Password is required' }).min(1, 'Password is required')
});

const forgotPasswordSchema = z.object({
    email: emailSchema
});

const resetPasswordSchema = z.object({
    password: passwordSchema
});

const changePasswordSchema = z
    .object({
        currentPassword: z
            .string({ error: 'Current password is required' })
            .min(1, 'Current password is required'),
        newPassword: passwordSchema
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
        message: 'New password must be different from your current password',
        path: ['newPassword']
    });

const setPasswordSchema = z
    .object({
        newPassword: passwordSchema,
        confirmPassword: z
            .string({ error: 'Please confirm your password' })
            .min(1, 'Please confirm your password')
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword']
    });

const logoutSchema = z
    .object({
        scope: z.enum(['global', 'local', 'others']).optional().default('global')
    })
    .optional()
    .default({ scope: 'global' });

const listCompaniesQuerySchema = z.object({
    search: z
        .string()
        .trim()
        .max(100, 'Search query must be at most 100 characters')
        .optional()
        .default(''),
    page: z.coerce
        .number({ error: 'Page must be a number' })
        .int('Page must be an integer')
        .min(1, 'Page must be at least 1')
        .optional()
        .default(1),
    limit: z.coerce
        .number({ error: 'Limit must be a number' })
        .int('Limit must be an integer')
        .min(1, 'Limit must be at least 1')
        .max(100, 'Limit must be at most 100')
        .optional()
        .default(20)
});

const createCompanySchema = z.object({
    name: z
        .string({ error: 'Company name is required' })
        .transform((val) => val.trim().replace(/\s+/g, ' '))
        .pipe(
            z
                .string()
                .min(2, 'Company name must be at least 2 characters long')
                .max(100, 'Company name must be at most 100 characters long')
        )
});

const uuidParamSchema = z.object({
    id: z.uuid('Invalid ID format')
});

const experienceIdParamSchema = z.object({
    experienceId: z.uuid('Invalid experienceId format')
});

const paginationQuerySchema = z.object({
    page: z.coerce
        .number({ error: 'Page must be a number' })
        .int('Page must be an integer')
        .min(1, 'Page must be at least 1')
        .optional()
        .default(1),
    limit: z.coerce
        .number({ error: 'Limit must be a number' })
        .int('Limit must be an integer')
        .min(1, 'Limit must be at least 1')
        .max(50, 'Limit must be at most 50')
        .optional()
        .default(10)
});

const EXPERIENCE_RESULTS = ['Selected', 'Rejected'];

const listExperiencesQuerySchema = z.object({
    company: z.string().trim().max(100).optional(),
    company_id: z.uuid('Invalid company_id format').optional(),
    year: z.coerce
        .number({ error: 'Year must be a number' })
        .int('Year must be an integer')
        .min(2000, 'Year must be 2000 or later')
        .max(2100, 'Year must be 2100 or earlier')
        .optional(),
    type: z.string().trim().min(1).max(50).optional(),
    role: z.string().trim().min(1).max(100).optional(),
    result: z
        .enum(EXPERIENCE_RESULTS, {
            error: `Result must be one of: ${EXPERIENCE_RESULTS.join(', ')}`
        })
        .optional(),
    page: z.coerce
        .number({ error: 'Page must be a number' })
        .int('Page must be an integer')
        .min(1, 'Page must be at least 1')
        .optional()
        .default(1),
    limit: z.coerce
        .number({ error: 'Limit must be a number' })
        .int('Limit must be an integer')
        .min(1, 'Limit must be at least 1')
        .max(50, 'Limit must be at most 50')
        .optional()
        .default(10)
});

const experienceFields = {
    company_id: z.uuid('Valid company_id is required'),
    role: z
        .string({ error: 'Role is required' })
        .trim()
        .min(2, 'Role must be at least 2 characters long')
        .max(100, 'Role must be at most 100 characters long'),
    year: z.coerce
        .number({ error: 'Year is required' })
        .int('Year must be an integer')
        .min(2000, 'Year must be 2000 or later')
        .max(2100, 'Year must be 2100 or earlier'),
    type: z
        .string({ error: 'Type is required' })
        .trim()
        .min(2, 'Type must be at least 2 characters long')
        .max(50, 'Type must be at most 50 characters long'),
    result: z.enum(EXPERIENCE_RESULTS, {
        error: `Result must be one of: ${EXPERIENCE_RESULTS.join(', ')}`
    }),
    content: z
        .string({ error: 'Content is required' })
        .min(1, 'Content is required')
        .max(50000, 'Content must be at most 50,000 characters long'),
    is_anonymous: z.boolean().optional().default(false)
};

const createExperienceSchema = z.object(experienceFields);

const updateExperienceSchema = z
    .object({
        company_id: experienceFields.company_id.optional(),
        role: experienceFields.role.optional(),
        year: experienceFields.year.optional(),
        type: experienceFields.type.optional(),
        result: experienceFields.result.optional(),
        content: experienceFields.content.optional(),
        is_anonymous: z.boolean().optional()
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'At least one field must be provided to update'
    });

module.exports = {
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
    logoutSchema,
    listCompaniesQuerySchema,
    createCompanySchema,
    uuidParamSchema,
    experienceIdParamSchema,
    paginationQuerySchema,
    listExperiencesQuerySchema,
    createExperienceSchema,
    updateExperienceSchema
};
