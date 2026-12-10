import { z } from 'zod';

const uuid = z.uuid();
const httpUrl = z.url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));
const nullableOptional = (schema) => schema.nullable().optional();

export const merchantRegistrationSchema = z.strictObject({
    businessName: z.string().trim().min(2).max(160),
    businessType: nullableOptional(z.string().trim().min(2).max(80)),
    description: nullableOptional(z.string().trim().min(1).max(2000)),
    logo: nullableOptional(httpUrl),
});

export const merchantProfileUpdateSchema = z.strictObject({
    businessName: z.string().trim().min(2).max(160).optional(),
    businessType: nullableOptional(z.string().trim().min(2).max(80)),
    description: nullableOptional(z.string().trim().min(1).max(2000)),
    logo: nullableOptional(httpUrl),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one profile field to update.' });

export const documentUploadSchema = z.strictObject({
    type: z.enum(['BUSINESS_REGISTRATION', 'TAX_DOCUMENT', 'IDENTITY', 'OTHER']),
    notes: nullableOptional(z.string().trim().min(1).max(1000)),
});

export const merchantIdSchema = z.strictObject({ merchantId: uuid });
export const documentIdSchema = z.strictObject({ documentId: uuid });

export const verificationDecisionSchema = z.strictObject({
    status: z.enum(['VERIFIED', 'REJECTED']),
    notes: nullableOptional(z.string().trim().min(1).max(1000)),
});

export const storeCreateSchema = z.strictObject({
    name: z.string().trim().min(2).max(160),
    description: nullableOptional(z.string().trim().min(1).max(2000)),
    logo: nullableOptional(httpUrl),
    coverImage: nullableOptional(httpUrl),
    phone: nullableOptional(z.string().trim().min(7).max(24)),
    email: nullableOptional(z.email()),
    communeId: z.coerce.number().int().positive(),
    address: nullableOptional(z.string().trim().min(1).max(240)),
    latitude: nullableOptional(z.number().min(-90).max(90)),
    longitude: nullableOptional(z.number().min(-180).max(180)),
    openingHours: nullableOptional(z.record(z.string(), z.unknown())),
});

export const storeUpdateSchema = z.strictObject({
    name: z.string().trim().min(2).max(160).optional(),
    description: nullableOptional(z.string().trim().min(1).max(2000)),
    logo: nullableOptional(httpUrl),
    coverImage: nullableOptional(httpUrl),
    phone: nullableOptional(z.string().trim().min(7).max(24)),
    email: nullableOptional(z.email()),
    communeId: z.coerce.number().int().positive().optional(),
    address: nullableOptional(z.string().trim().min(1).max(240)),
    latitude: nullableOptional(z.number().min(-90).max(90)),
    longitude: nullableOptional(z.number().min(-180).max(180)),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    openingHours: nullableOptional(z.record(z.string(), z.unknown())),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one store field to update.' });

export const storeIdSchema = z.strictObject({ storeId: uuid });
export const branchIdSchema = z.strictObject({ storeId: uuid, branchId: uuid });

export const branchCreateSchema = z.strictObject({
    name: z.string().trim().min(2).max(160),
    phone: nullableOptional(z.string().trim().min(7).max(24)),
    communeId: z.coerce.number().int().positive(),
    address: nullableOptional(z.string().trim().min(1).max(240)),
    latitude: nullableOptional(z.number().min(-90).max(90)),
    longitude: nullableOptional(z.number().min(-180).max(180)),
    isMain: z.boolean().optional(),
    isActive: z.boolean().optional(),
});

export const branchUpdateSchema = z.strictObject({
    name: z.string().trim().min(2).max(160).optional(),
    phone: nullableOptional(z.string().trim().min(7).max(24)),
    communeId: z.coerce.number().int().positive().optional(),
    address: nullableOptional(z.string().trim().min(1).max(240)),
    latitude: nullableOptional(z.number().min(-90).max(90)),
    longitude: nullableOptional(z.number().min(-180).max(180)),
    isMain: z.boolean().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one branch field to update.' });

const permissionsSchema = z.array(z.enum([
    'MANAGE_STORE',
    'MANAGE_BRANCHES',
    'MANAGE_EMPLOYEES',
    'MANAGE_PRODUCTS',
    'MANAGE_INVENTORY',
    'VIEW_INVENTORY',
    'MANAGE_ORDERS',
    'VIEW_ANALYTICS',
])).max(20);

export const employeeCreateSchema = z.strictObject({
    userId: uuid,
    role: z.enum(['MANAGER', 'STAFF', 'ACCOUNTANT', 'VIEWER']),
    permissions: permissionsSchema.optional(),
});

export const employeeIdSchema = z.strictObject({ storeId: uuid, employeeId: uuid });

export const employeeUpdateSchema = z.strictObject({
    role: z.enum(['MANAGER', 'STAFF', 'ACCOUNTANT', 'VIEWER']).optional(),
    permissions: permissionsSchema.optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one employee field to update.' });
