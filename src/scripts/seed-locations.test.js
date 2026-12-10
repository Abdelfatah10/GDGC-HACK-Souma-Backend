import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
    fetchCommunesFromOpenData,
    normalizeCommunes,
    normalizeWilayas,
} from './seed-locations.js';

const wilayaDataFile = fileURLToPath(new URL('../../data/wilaya.json', import.meta.url));

test('Wilaya seed data maps the 58 local records to Souma location fields', async () => {
    const records = JSON.parse(await readFile(wilayaDataFile, 'utf8'));
    const wilayas = normalizeWilayas(records);

    assert.equal(wilayas.length, 58);
    assert.deepEqual(wilayas[0], {
        id: 1,
        name: 'Adrar',
        nameAr: 'أدرار',
        nameFr: 'Adrar',
    });
});

test('public commune API uses the OpenAdminData endpoint without credentials', async () => {
    let request;
    const communes = [{ id: 'DZ016_algiers_algiers', name_en: 'Algiers' }];
    await assert.rejects(
        fetchCommunesFromOpenData({
            fetchImpl: async (url, options) => {
                request = { url: String(url), options };
                return {
                    ok: true,
                    json: async () => ({ count: 2, entities: communes }),
                };
            },
        }),
        /complete entities array/,
    );

    await fetchCommunesFromOpenData({
        fetchImpl: async (url, options) => {
            request = { url: String(url), options };
            return {
                ok: true,
                json: async () => ({ count: communes.length, entities: communes }),
            };
        },
    });
    assert.equal(request.url, 'https://api.openadmindata.org/api/v1/dz/commune.json');
    assert.equal(request.options.method, 'GET');
    assert.deepEqual(request.options.headers, { Accept: 'application/json' });
});

test('OpenAdminData commune records map localized names and stable IDs', () => {
    const records = [{
        id: 'DZ016_algiers_bab-el-oued',
        name_en: 'Bab El Oued',
        name_local: 'باب الوادي',
    }];
    const [commune] = normalizeCommunes(records, new Set([16]));
    const [repeatedCommune] = normalizeCommunes(records, new Set([16]));

    assert.deepEqual(commune, {
        id: commune.id,
        name: 'Bab El Oued',
        nameAr: 'باب الوادي',
        nameFr: 'Bab El Oued',
        wilayaId: 16,
    });
    assert.ok(Number.isSafeInteger(commune.id));
    assert.equal(commune.id, repeatedCommune.id);

    assert.deepEqual(
        normalizeCommunes(
            [{ id: '101', name: 'Legacy commune', wilaya_id: '16' }],
            new Set([16]),
        ),
        [{
            id: 101,
            name: 'Legacy commune',
            nameAr: 'Legacy commune',
            nameFr: 'Legacy commune',
            wilayaId: 16,
        }],
    );
    assert.throws(
        () => normalizeCommunes([{
            id: 'DZ099_unknown',
            name_en: 'Unknown',
        }], new Set([16])),
        /invalid or duplicate record/,
    );
});
