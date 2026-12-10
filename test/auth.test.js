import assert from 'node:assert/strict';
import { test } from 'node:test';

if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
}
if (!process.env.JWT_ACCESS_SECRET) {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123456';
}
if (!process.env.JWT_REFRESH_SECRET) {
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-123456';
}

const [
    { registerSchema, loginSchema },
    { register },
    { generateAccessToken, verifyAccessToken, generateRefreshToken, verifyRefreshToken },
] = await Promise.all([
    import('../src/modules/auth/auth.validator.js'),
    import('../src/modules/auth/auth.service.js'),
    import('../src/services/jwt.service.js'),
]);

test('phone-only signup is explicitly unavailable without an SMS provider', async () => {
    const result = registerSchema.safeParse({
        fullName: 'Test User',
        phone: '+213555123456',
        password: 'a-valid-password-1',
    });

    assert.equal(result.success, true);
    await assert.rejects(
        register(result.data),
        (error) => error.code === 'PHONE_VERIFICATION_UNAVAILABLE',
    );
});

test('registration validation rejects client-assigned roles and weak passwords', () => {
    const validRegistration = registerSchema.safeParse({
        fullName: 'Test User',
        email: 'User@example.com',
        password: 'a-valid-password-1',
    });
    const result = registerSchema.safeParse({
        fullName: 'Test User',
        email: 'user@example.com',
        password: 'short',
        role: 'ADMIN',
    });

    assert.equal(validRegistration.success, true);
    if (validRegistration.success) {
        assert.equal(validRegistration.data.email, 'user@example.com');
    }
    assert.equal(result.success, false);
});

test('registration defaults to USER and permits MERCHANT only with a business profile', () => {
    const user = registerSchema.safeParse({
        fullName: 'Test User',
        email: 'user@example.com',
        password: 'a-valid-password-1',
    });
    const merchant = registerSchema.safeParse({
        fullName: 'Test Merchant',
        email: 'merchant@example.com',
        password: 'a-valid-password-1',
        role: 'MERCHANT',
        merchantProfile: { businessName: 'Example Shop' },
    });
    const merchantWithoutProfile = registerSchema.safeParse({
        fullName: 'Test Merchant',
        email: 'merchant@example.com',
        password: 'a-valid-password-1',
        role: 'MERCHANT',
    });
    const userWithMerchantProfile = registerSchema.safeParse({
        fullName: 'Test User',
        email: 'user@example.com',
        password: 'a-valid-password-1',
        role: 'USER',
        merchantProfile: { businessName: 'Example Shop' },
    });
    const admin = registerSchema.safeParse({
        fullName: 'Test Admin',
        email: 'admin@example.com',
        password: 'a-valid-password-1',
        role: 'ADMIN',
    });

    assert.equal(user.success, true);
    if (user.success) assert.equal(user.data.role, 'USER');
    assert.equal(merchant.success, true);
    assert.equal(merchantWithoutProfile.success, false);
    assert.equal(userWithMerchantProfile.success, false);
    assert.equal(admin.success, false);
});

test('login accepts an identifier and password without accepting extra fields', () => {
    assert.equal(loginSchema.safeParse({
        identifier: 'person@example.com',
        password: 'password',
    }).success, true);
    assert.equal(loginSchema.safeParse({
        identifier: 'person@example.com',
        password: 'password',
        role: 'ADMIN',
    }).success, false);
});

test('access and refresh JWTs enforce the expected claims and signatures', () => {
    const claims = {
        sub: '0d723dde-cf15-41c5-825d-839c916716d1',
        role: 'USER',
        tokenVersion: 3,
    };
    const accessToken = generateAccessToken(claims);
    const refreshToken = generateRefreshToken(claims);

    assert.equal(verifyAccessToken(accessToken).tokenVersion, 3);
    assert.equal(verifyRefreshToken(refreshToken).sub, claims.sub);
    assert.throws(
        () => verifyAccessToken(`${accessToken.slice(0, -1)}x`),
        (error) => error.code === 'INVALID_ACCESS_TOKEN',
    );
});
