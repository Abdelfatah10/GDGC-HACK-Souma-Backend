import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { connectToDatabase, disconnectFromDatabase } from '../config/prisma.js';
import prisma from '../config/prisma.js';
import { logger } from '../utils/logger.js';

const WILAYA_FILE = fileURLToPath(new URL('../../data/wilaya.json', import.meta.url));
const COMMUNE_API_URL = 'https://api.openadmindata.org/api/v1/dz/commune.json';
const BATCH_SIZE = 50;
const API_TIMEOUT_MS = 30_000;

const textValue = (...values) => values.find(
    (value) => typeof value === 'string' && value.trim(),
)?.trim();

export const normalizeWilayas = (records) => {
    if (!Array.isArray(records) || records.length === 0) {
        throw new Error('Wilaya seed data must be a non-empty array.');
    }

    const ids = new Set();
    return records.map((record) => {
        const id = Number(record?.id);
        const name = textValue(record?.nameEn);
        const nameAr = textValue(record?.nameAr);
        if (!Number.isSafeInteger(id) || id < 1 || !name || !nameAr || ids.has(id)) {
            throw new Error('Wilaya seed data contains an invalid or duplicate record.');
        }
        ids.add(id);
        return { id, name, nameAr, nameFr: textValue(record?.nameFr) ?? name };
    });
};

export const normalizeCommunes = (records, validWilayaIds) => {
    if (!Array.isArray(records) || records.length === 0) {
        throw new Error('Commune API returned no commune records.');
    }

    const ids = new Set();
    return records.map((record) => {
        const sourceId = record?.id;
        const wilayaMatch = typeof sourceId === 'string'
            ? sourceId.match(/^DZ(\d{3})_/)
            : null;
        const numericSourceId = Number(sourceId);
        const id = Number.isSafeInteger(numericSourceId) && numericSourceId > 0
            ? numericSourceId
            : stableCommuneId(sourceId);
        const wilayaId = Number(
            record?.wilaya_id
            ?? record?.wilayaId
            ?? wilayaMatch?.[1],
        );
        const name = textValue(record?.name, record?.nameEn, record?.name_en);
        if (
            !Number.isSafeInteger(id)
            || id < 1
            || id > 2_147_483_647
            || !Number.isSafeInteger(wilayaId)
            || !validWilayaIds.has(wilayaId)
            || !name
            || typeof sourceId !== 'string' && !Number.isSafeInteger(numericSourceId)
            || typeof sourceId === 'string' && !sourceId.trim()
            || ids.has(id)
        ) {
            throw new Error('Commune API data contains an invalid or duplicate record.');
        }
        ids.add(id);
        return {
            id,
            name,
            nameAr: textValue(record?.nameAr, record?.name_ar, record?.name_local) ?? name,
            nameFr: textValue(record?.nameFr, record?.name_fr) ?? name,
            wilayaId,
        };
    });
};

const stableCommuneId = (sourceId) => {
    if (typeof sourceId !== 'string' || !sourceId.trim()) return Number.NaN;
    const digest = createHash('sha256').update(`souma-commune-v1:${sourceId}`).digest();
    return (digest.readUInt32BE(0) % 2_147_483_646) + 1;
};

export const fetchCommunesFromOpenData = async ({ fetchImpl = globalThis.fetch } = {}) => {
    if (typeof fetchImpl !== 'function') {
        throw new TypeError('A fetch implementation is required.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    let response;
    try {
        response = await fetchImpl(COMMUNE_API_URL, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });
    } catch (error) {
        const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError';
        throw new Error(timedOut ? 'Commune API request timed out.' : 'Could not connect to the commune API.');
    } finally {
        clearTimeout(timeout);
    }

    if (!response.ok) {
        throw new Error(`Commune API request failed with HTTP ${response.status}.`);
    }

    let payload;
    try {
        payload = await response.json();
    } catch {
        throw new Error('Commune API returned invalid JSON.');
    }
    if (
        !Array.isArray(payload?.entities)
        || payload.entities.length === 0
        || !Number.isSafeInteger(payload.count)
        || payload.count !== payload.entities.length
    ) {
        throw new Error('Commune API response must contain a complete entities array.');
    }
    return payload.entities;
};

export const upsertLocationRecords = async (model, records) => {
    for (let offset = 0; offset < records.length; offset += BATCH_SIZE) {
        const operations = records.slice(offset, offset + BATCH_SIZE).map((record) => {
            const { id, ...data } = record;
            return model.upsert({
                where: { id },
                create: record,
                update: data,
            });
        });
        await prisma.$transaction(operations);
    }
    return records.length;
};

const assertWilayasExist = async (wilayas) => {
    const expectedIds = wilayas.map(({ id }) => id);
    const existing = await prisma.wilaya.findMany({
        where: { id: { in: expectedIds } },
        select: { id: true },
    });
    if (existing.length !== expectedIds.length) {
        throw new Error('Some wilayas are missing. Run npm run seed:wilayas first.');
    }
};

export const loadWilayaData = async () => {
    const contents = await readFile(WILAYA_FILE, 'utf8');
    return normalizeWilayas(JSON.parse(contents));
};

const loadCommunes = async (wilayas) => {
    const sourceRecords = await fetchCommunesFromOpenData();
    return normalizeCommunes(sourceRecords, new Set(wilayas.map(({ id }) => id)));
};

const main = async () => {
    let exitCode = 0;
    try {
        const target = process.argv[2] ?? 'all';
        if (!['wilayas', 'communes', 'all'].includes(target)) {
            throw new Error('Choose a seed target: wilayas, communes, or all.');
        }

        const wilayas = await loadWilayaData();
        const communes = target === 'communes' || target === 'all'
            ? await loadCommunes(wilayas)
            : null;

        await connectToDatabase();
        const result = {};
        if (target === 'wilayas' || target === 'all') {
            result.wilayas = { processed: await upsertLocationRecords(prisma.wilaya, wilayas) };
        }
        if (communes) {
            if (target === 'communes') await assertWilayasExist(wilayas);
            result.communes = { processed: await upsertLocationRecords(prisma.commune, communes) };
        }
        logger.info('Location seed completed', result);
    } catch (error) {
        exitCode = 1;
        logger.error('Location seed failed', {
            errorName: error?.name || 'Error',
            errorCode: error?.code,
            message: error?.message,
        });
    } finally {
        try {
            await disconnectFromDatabase();
        } catch (error) {
            exitCode = 1;
            logger.error('Location seed database disconnect failed', {
                errorName: error?.name || 'Error',
                errorCode: error?.code,
            });
        }
    }
    process.exitCode = exitCode;
};

const isDirectExecution = process.argv[1]
    && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isDirectExecution) void main();
