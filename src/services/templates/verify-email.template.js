import { buildEmailTemplate, getFrontendUrl } from './email-template.utils.js';

export const verifyEmailTemplate = (token) => {
    return buildEmailTemplate({
        subject: 'Verify Your Email Address - Souma',
        heading: 'Verify your email address',
        paragraphs: [
            'Thank you for registering with Souma. Verify your email address to activate your account.',
            'If you did not create this account, you can ignore this email.',
        ],
        button: {
            label: 'Verify email',
            url: getFrontendUrl(`/verify-email/${encodeURIComponent(token)}`),
        },
    });
};