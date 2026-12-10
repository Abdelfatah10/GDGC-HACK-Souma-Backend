import fetch from 'node-fetch';
import { ENV } from '../config/env.js';



const RECAPTCHA_SECRET = ENV.RECAPTCHA_SECRET;
const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

export async function verifyRecaptcha(token) {
    const url = RECAPTCHA_VERIFY_URL;
    const params = new URLSearchParams();
    params.append('secret', RECAPTCHA_SECRET);
    params.append('response', token);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: params,
            timeout: 5000
        });
        const data = await response.json();
        return data.success && data.score >= 0.7;
    } catch (error) {
        if (ENV.NODE_ENV !== "production") {
            console.error("Google token verification error:", error);
        }  
        return false;
    }
}