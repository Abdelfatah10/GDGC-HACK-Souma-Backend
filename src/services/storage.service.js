import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    ListObjectsCommand,
    DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'node:fs';
import { AppError } from '../utils/AppError.js';

let client;

const getStorageConfig = () => {
    const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;
    const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
    const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
    const BUCKET_NAME = process.env.BUCKET_NAME || process.env.R2_BUCKET_NAME;
    if (!CLOUDFLARE_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !BUCKET_NAME) {
        throw new AppError('Object storage is not configured.', 503, 'STORAGE_NOT_CONFIGURED');
    }
    return { CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, BUCKET_NAME };
};

const getClient = () => {
    if (!client) {
        const { CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = getStorageConfig();
        client = new S3Client({
            region: 'auto',
            endpoint: `https://${CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
            credentials: {
                accessKeyId: R2_ACCESS_KEY_ID,
                secretAccessKey: R2_SECRET_ACCESS_KEY,
            },
            forcePathStyle: true,
        });
    }
    return client;
};

export async function uploadFile(filePath, key) {
    const { BUCKET_NAME } = getStorageConfig();
    try {
        await getClient().send(new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: fs.createReadStream(filePath),
        }));
        return { path: key, url: await getPresignedUrl(key) };
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('File upload failed.', 502, 'FILE_UPLOAD_FAILED');
    }
}

export async function uploadBuffer(file, key) {
    const { BUCKET_NAME } = getStorageConfig();
    try {
        await getClient().send(new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
            ContentDisposition: 'attachment',
        }));
        return { path: key };
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('File upload failed.', 502, 'FILE_UPLOAD_FAILED');
    }
}

export async function getPresignedUrl(key, expiresInSeconds = 900) {
    const { BUCKET_NAME } = getStorageConfig();
    return getSignedUrl(
        getClient(),
        new GetObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            ResponseContentDisposition: 'attachment',
        }),
        { expiresIn: expiresInSeconds },
    );
}

export async function deleteFile(key) {
    const { BUCKET_NAME } = getStorageConfig();
    try {
        return await getClient().send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('File deletion failed.', 502, 'FILE_DELETE_FAILED');
    }
}

export async function downloadFile(key, downloadPath) {
    const { BUCKET_NAME } = getStorageConfig();
    try {
        const data = await getClient().send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        const writeStream = fs.createWriteStream(downloadPath);
        await new Promise((resolve, reject) => {
            data.Body.pipe(writeStream)
                .on('finish', resolve)
                .on('error', reject);
        });
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('File download failed.', 502, 'FILE_DOWNLOAD_FAILED');
    }
}

export async function listFiles() {
    const { BUCKET_NAME } = getStorageConfig();
    try {
        const data = await getClient().send(new ListObjectsCommand({ Bucket: BUCKET_NAME }));
        return data.Contents || [];
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError('File listing failed.', 502, 'FILE_LIST_FAILED');
    }
}

export function deleteFileFromLocal(filePath) {
    return new Promise((resolve, reject) => {
        fs.unlink(filePath, (error) => {
            if (error) {
                reject(new AppError('Temporary file deletion failed.', 500, 'LOCAL_FILE_DELETE_FAILED'));
            } else {
                resolve();
            }
        });
    });
}
