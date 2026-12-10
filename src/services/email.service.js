import { transporter, brevoClient } from "../config/mail.js";
import { ENV } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function assertEmailDeliveryConfigured() {
    if (ENV.IS_USING_BREVO) {
        if (!ENV.BREVO_API_KEY || !(ENV.EMAIL_FROM || ENV.EMAIL_USER)) {
            throw new AppError('Email delivery is not configured.', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
        }
        return;
    }

    if (!ENV.EMAIL_HOST || !ENV.EMAIL_USER || !(ENV.EMAIL_PASSWORD || ENV.EMAIL_PASS)) {
        throw new AppError('Email delivery is not configured.', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
}

// Send email using Nodemailer
const SendEmailWithNodemailer = async (to, subject, textContent, htmlContent) => {
    const mailOptions = {
        from: ENV.EMAIL_FROM || `"Souma Team" <${ENV.EMAIL_USER}>`,
        to,
        subject,
        text: textContent,
        html: htmlContent,
    };
    await transporter.sendMail(mailOptions);
};

// Send email using Brevo (Sendinblue) API
const SendEmailWithBrevo = async (to, subject, textContent, htmlContent) => {
    const sendSmtpEmail = {
        sender: { name: "Souma Team", email: ENV.EMAIL_FROM || ENV.EMAIL_USER },
        to: [{ email: to }],
        subject,
        textContent,
        htmlContent,
    };
    await brevoClient.sendTransacEmail(sendSmtpEmail);
};


export async function sendEmail(to, { subject, textContent, htmlContent }) {
    assertEmailDeliveryConfigured();
    if (ENV.IS_USING_BREVO) {
        await SendEmailWithBrevo(to, subject, textContent, htmlContent);
    } else {
        await SendEmailWithNodemailer(to, subject, textContent, htmlContent);
    }
}

