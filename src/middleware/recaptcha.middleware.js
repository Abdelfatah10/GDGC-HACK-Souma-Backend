import { verifyRecaptcha } from "../services/recaptcha.service.js";
import { Errors } from "../errors/errors.js";
import { ENV } from "../config/env.js";



export const captchaMiddleware = async (req, res, next) => {
    if (ENV.NODE_ENV === "development") {
        return next();
    }
    const { captchaToken } = req.body;
    if (!captchaToken) {
        throw Errors.BAD_REQUEST('Captcha token is required');
    }
    const result = await verifyRecaptcha(captchaToken);
    if (!result) {
        throw Errors.BAD_REQUEST('Captcha verification failed');
    }
    next();
}
