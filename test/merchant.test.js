import assert from 'node:assert/strict';
import { test } from 'node:test';

if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
}

const [
    validators,
    { hasPermission },
] = await Promise.all([
    import('../src/modules/merchants/merchant.validator.js'),
    import('../src/modules/merchants/merchant.service.js'),
]);

test('merchant and store schemas reject client-assigned ids and roles', () => {
    assert.equal(validators.merchantRegistrationSchema.safeParse({
        businessName: 'Atlas Market',
        businessType: 'Retail',
        merchantId: '0d723dde-cf15-41c5-8296-1dc6c21d8dd1',
        role: 'ADMIN',
    }).success, false);

    assert.equal(validators.storeCreateSchema.safeParse({
        name: 'Central Store',
        communeId: 16,
        merchantId: '0d723dde-cf15-41c5-8296-1dc6c21d8dd1',
        status: 'SUSPENDED',
    }).success, false);
});

test('merchant document and verification decisions use schema enums', () => {
    assert.equal(validators.documentUploadSchema.safeParse({
        type: 'BUSINESS_REGISTRATION',
        notes: 'Business registration',
    }).success, true);
    assert.equal(validators.documentUploadSchema.safeParse({
        type: 'BUSINESS_REGISTRATION',
        fileUrl: 'https://example.com/registration.pdf',
    }).success, false);
    assert.equal(validators.verificationDecisionSchema.safeParse({
        status: 'VERIFIED',
        role: 'ADMIN',
    }).success, false);
    assert.equal(validators.verificationDecisionSchema.safeParse({
        status: 'PENDING',
    }).success, false);
});

test('employee permissions are strict arrays and never imply a store owner', () => {
    assert.equal(validators.employeeCreateSchema.safeParse({
        userId: '0d723dde-cf15-41c5-8296-1dc6c21d8dd1',
        role: 'MANAGER',
        permissions: ['MANAGE_BRANCHES', 'MANAGE_EMPLOYEES', 'MANAGE_INVENTORY', 'VIEW_INVENTORY'],
    }).success, true);
    assert.equal(validators.employeeCreateSchema.safeParse({
        userId: '0d723dde-cf15-41c5-8296-1dc6c21d8dd1',
        role: 'ADMIN',
        permissions: ['DELETE_ALL'],
    }).success, false);
    assert.equal(hasPermission({ permissions: ['MANAGE_BRANCHES'] }, 'MANAGE_BRANCHES'), true);
    assert.equal(hasPermission({ permissions: ['VIEW_ANALYTICS'] }, 'MANAGE_STORE'), false);
});
