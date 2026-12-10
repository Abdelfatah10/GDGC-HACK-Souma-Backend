import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';

if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
}
if (!process.env.JWT_ACCESS_SECRET) {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123456';
}
if (!process.env.JWT_REFRESH_SECRET) {
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-123456';
}

const { default: app } = await import('../src/app.js');
let server;
let baseUrl;

before(async () => {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
    }
});

test('health endpoint returns a request id and healthy response', async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.meta.requestId, response.headers.get('x-request-id'));
});

test('unknown routes use the standard not-found response', async () => {
    const response = await fetch(`${baseUrl}/api/v1/not-a-route`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.code, 'ROUTE_NOT_FOUND');
});

test('user routes require authentication', async () => {
    const response = await fetch(`${baseUrl}/api/v1/users/me`);
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.code, 'MISSING_ACCESS_TOKEN');
});

test('shopping feature routes are mounted and require authentication', async () => {
    const response = await fetch(`${baseUrl}/api/v1/shopping/cart`);
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.code, 'MISSING_ACCESS_TOKEN');
});

test('OpenAPI spec documents the health route', async () => {
    const response = await fetch(`${baseUrl}/api/openapi.json`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.ok(body.paths['/api/v1/health']);
    assert.ok(body.paths['/api/v1/auth/register']);
    assert.ok(body.paths['/api/v1/users/me/addresses']);
    assert.ok(body.paths['/api/v1/shopping/checkout']);
    assert.ok(body.paths['/api/v1/admin/reports']);
});
