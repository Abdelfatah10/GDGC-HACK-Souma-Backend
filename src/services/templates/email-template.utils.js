import { ENV } from '../../config/env.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
}[character]));

const safeHttpUrl = (value) => {
    if (!value) {
        return null;
    }

    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new TypeError('Email action links must use HTTP or HTTPS.');
    }
    return url.toString();
};

export const getFrontendUrl = (path) => {
    const frontendUrl = ENV.FRONTEND_URL;
    if (!frontendUrl) {
        throw new Error('FRONTEND_URL must be configured to render email action links.');
    }

    const baseUrl = safeHttpUrl(`${frontendUrl.replace(/\/+$/, '')}/`);
    return safeHttpUrl(new URL(path.replace(/^\/+/, ''), baseUrl).toString());
};

export const buildEmailTemplate = ({
    subject,
    heading,
    greeting = 'Hello,',
    paragraphs = [],
    button,
}) => {
    const safeSubject = String(subject).replace(/[\r\n]+/g, ' ').trim();
    const safeParagraphs = paragraphs
        .filter((paragraph) => paragraph != null && String(paragraph).trim())
        .map((paragraph) => String(paragraph));
    const buttonUrl = safeHttpUrl(button?.url);

    const textContent = [
        greeting,
        '',
        heading,
        '',
        ...safeParagraphs,
        ...(buttonUrl ? ['', `${button.label}: ${buttonUrl}`] : []),
        '',
        'Regards,',
        'Souma Team',
        '',
        'This is an automated email. Please do not reply to this message.',
    ].join('\n');

    const htmlParagraphs = safeParagraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\r?\n/g, '<br>')}</p>`)
        .join('\n');
    const htmlButton = buttonUrl
        ? `<div style="text-align: center; margin: 30px 0;">
                <a href="${escapeHtml(buttonUrl)}" style="background-color: #4285F4; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                    ${escapeHtml(button.label)}
                </a>
            </div>`
        : '';

    const htmlContent = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="border: 1px solid #ddd; border-radius: 5px; padding: 20px; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4285F4;">${escapeHtml(heading)}</h2>
                <p>${escapeHtml(greeting)}</p>
                ${htmlParagraphs}
                ${htmlButton}
                <p style="margin-top: 25px;">
                    Regards,<br>
                    <strong>Souma Team</strong>
                </p>
                <p style="margin-top: 20px; border-top: 1px solid #ddd; padding-top: 10px; font-size: 12px; color: #666;">
                    This is an automated email. Please do not reply to this message.
                </p>
            </div>
            <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #999;">
                <p>&copy; ${new Date().getFullYear()} Souma. All rights reserved.</p>
            </div>
        </div>
    `;

    return {
        subject: safeSubject,
        textContent,
        htmlContent,
    };
};

export const emailGreeting = (name) => {
    const safeName = String(name ?? '').trim();
    return safeName ? `Hello ${safeName},` : 'Hello,';
};

export const requireEmailText = (value, fieldName) => {
    const text = String(value ?? '').trim();
    if (!text) {
        throw new TypeError(`${fieldName} is required to render this email.`);
    }
    return text;
};
