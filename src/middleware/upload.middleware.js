import multer from "multer";
import { Errors } from "../errors/errors.js";

const allowedMimeTypes = {
    "image/jpeg": true,
    "image/png": true,
    "image/webp": true
};

const MAX_SIZES = {
    avatar: 1 * 1024 * 1024,
    badge: 2 * 1024 * 1024,
    announcement: 5 * 1024 * 1024,
};

const imageFileFilter = (req, file, cb) => {
    if (!allowedMimeTypes[file.mimetype]) {
        return cb(Errors.INVALID_FILE_TYPE());
    }

    cb(null, true);
};

export const imageUpload = multer({
    storage: multer.memoryStorage(),
    fileFilter: imageFileFilter,
    limits: {
        fileSize: MAX_SIZES.announcement
    }
});

const allowedDocumentMimeTypes = new Set([
    'application/pdf',
    'image/jpeg',
    'image/png',
]);

export const documentUpload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        if (!allowedDocumentMimeTypes.has(file.mimetype)) {
            return cb(Errors.INVALID_FILE_TYPE());
        }
        cb(null, true);
    },
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
    },
});

export const validateImageSize = (req, res, next) => {
    if (!req.file) {
        return next();
    }

    const maxSize = MAX_SIZES[req.file.fieldname];

    if (!maxSize) {
        throw Errors.INVALID_FILE_TYPE();
    }

    if (req.file.size > maxSize) {
        throw Errors.FILE_TOO_LARGE(`Maximum size for ${req.file.fieldname} is ${maxSize / (1024 * 1024)} MB`);
    }

    next();
};