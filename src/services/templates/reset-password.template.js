import { buildEmailTemplate, getFrontendUrl } from './email-template.utils.js';

export const resetPasswordTemplate = (token) => {
    return buildEmailTemplate({
        subject: 'Reset Your Password - Souma',
        heading: 'Reset your password',
        paragraphs: [
            'We received a request to reset your Souma password. Use the button below to choose a new password.',
            'If you did not request this password reset, you can ignore this email. Your password will not be changed.',
        ],
        button: {
            label: 'Reset password',
            url: getFrontendUrl(`/reset-password/${encodeURIComponent(token)}`),
        },
    });
};