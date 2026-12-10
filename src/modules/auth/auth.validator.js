import { z } from 'zod';

const password = z.string()
    .min(10)
    .max(72)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.');

const email = z.email().trim().toLowerCase();
const merchantProfileSchema = z.strictObject({
    businessName: z.string().trim().min(2).max(160),
    businessType: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().min(1).max(2000).optional(),
});

export const registerSchema = z.strictObject({
    fullName: z.string().trim().min(2).max(120),
    email: email.optional(),
    phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/).optional(),
    password,
    role: z.enum(['USER', 'MERCHANT']).default('USER'),
    merchantProfile: merchantProfileSchema.optional(),
}).refine((value) => Boolean(value.email || value.phone), {
    message: 'Provide an email address or phone number.',
    path: ['email'],
}).refine((value) => (
    value.role === 'MERCHANT'
        ? Boolean(value.merchantProfile)
        : !value.merchantProfile
), {
    message: 'Merchant accounts require a business profile; user accounts cannot include one.',
    path: ['merchantProfile'],
});

export const loginSchema = z.strictObject({
    identifier: z.string().trim().min(3).max(254),
    password: z.string().min(1).max(72),
});

export const googleLoginSchema = z.strictObject({
    credential: z.string().min(1).max(8192),
});

export const actionTokenSchema = z.strictObject({
    token: z.string().min(20).max(256),
});

export const emailSchema = z.strictObject({
    email,
});

export const resetPasswordSchema = z.strictObject({
    token: z.string().min(20).max(256),
    password,
});
