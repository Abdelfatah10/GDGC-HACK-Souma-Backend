import nodemailer from 'nodemailer';
import SibApiV3Sdk from 'sib-api-v3-sdk';
import { ENV } from './env.js';


// Configure Nodemailer transporter
export const transporter = nodemailer.createTransport({
    host: ENV.EMAIL_HOST,
    port: ENV.EMAIL_PORT,
    secure: ENV.EMAIL_SECURE,
    family: 4, // Use IPv4
    auth: {
        user: ENV.EMAIL_USER,
        pass: ENV.EMAIL_PASSWORD || ENV.EMAIL_PASS,
    },
});


// Configure Brevo client
const client = SibApiV3Sdk.ApiClient.instance;
const apiKey = client.authentications['api-key'];
apiKey.apiKey = ENV.BREVO_API_KEY;

export const brevoClient = new SibApiV3Sdk.TransactionalEmailsApi();