import { z } from 'zod';

const uuid = z.uuid();
const slug = z.string().trim().toLowerCase().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and single hyphens.');
const optionalSlug = z.string().trim().toLowerCase().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional();
const sku = z.string().trim().toUpperCase().min(1).max(100).regex(/^[A-Z0-9][A-Z0-9._/-]*$/, 'SKU contains invalid characters.');
const barcode = z.string().trim().regex(/^\d{8,14}$/, 'Barcode must contain 8 to 14 digits.');
const jsonObject = z.record(z.string(), z.unknown());
const httpUrl = z.url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol), 'URL must use HTTP or HTTPS.');

export const idParamSchema = z.strictObject({ id: uuid });
export const categoryIdParamSchema = z.strictObject({ categoryId: uuid });
export const brandIdParamSchema = z.strictObject({ brandId: uuid });
export const productIdParamSchema = z.strictObject({ productId: uuid });
export const variantIdParamSchema = z.strictObject({ variantId: uuid });
export const imageIdParamSchema = z.strictObject({ imageId: uuid });

export const createCategorySchema = z.strictObject({
    name: z.string().trim().min(1).max(120),
    slug: optionalSlug,
    description: z.string().trim().max(2000).nullable().optional(),
    image: httpUrl.nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(-2147483648).max(2147483647).optional(),
    parentId: uuid.nullable().optional(),
});

export const updateCategorySchema = z.strictObject({
    name: z.string().trim().min(1).max(120).optional(),
    slug: optionalSlug,
    description: z.string().trim().max(2000).nullable().optional(),
    image: httpUrl.nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(-2147483648).max(2147483647).optional(),
    parentId: uuid.nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one category field to update.' });

export const createBrandSchema = z.strictObject({
    name: z.string().trim().min(1).max(120),
    slug: optionalSlug,
    logo: httpUrl.nullable().optional(),
    isActive: z.boolean().optional(),
});

export const updateBrandSchema = z.strictObject({
    name: z.string().trim().min(1).max(120).optional(),
    slug: optionalSlug,
    logo: httpUrl.nullable().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one brand field to update.' });

export const createProductSchema = z.strictObject({
    name: z.string().trim().min(1).max(200),
    slug: optionalSlug,
    description: z.string().trim().max(5000).nullable().optional(),
    categoryId: uuid,
    brandId: uuid.nullable().optional(),
    condition: z.enum(['NEW', 'USED', 'REFURBISHED']).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
    specifications: jsonObject.nullable().optional(),
});

export const updateProductSchema = z.strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    slug: optionalSlug,
    description: z.string().trim().max(5000).nullable().optional(),
    categoryId: uuid.optional(),
    brandId: uuid.nullable().optional(),
    condition: z.enum(['NEW', 'USED', 'REFURBISHED']).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
    specifications: jsonObject.nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one product field to update.' });

export const productStatusSchema = z.strictObject({
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
});

export const createProductImageSchema = z.strictObject({
    url: httpUrl,
    alt: z.string().trim().max(240).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).max(2147483647).optional(),
    isPrimary: z.boolean().optional(),
});

export const updateProductImageSchema = z.strictObject({
    url: httpUrl.optional(),
    alt: z.string().trim().max(240).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).max(2147483647).optional(),
    isPrimary: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one image field to update.' });

export const createVariantSchema = z.strictObject({
    name: z.string().trim().min(1).max(200),
    sku: sku.nullable().optional(),
    barcode: barcode.nullable().optional(),
    attributes: jsonObject.nullable().optional(),
    isActive: z.boolean().optional(),
});

export const updateVariantSchema = z.strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    sku: sku.nullable().optional(),
    barcode: barcode.nullable().optional(),
    attributes: jsonObject.nullable().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one variant field to update.' });

export const updateVariantAttributesSchema = z.strictObject({
    attributes: jsonObject.nullable(),
});

export const paginationSchema = z.strictObject({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export const publicProductQuerySchema = z.strictObject({
    q: z.string().trim().min(1).max(200).optional(),
    categoryId: uuid.optional(),
    brandId: uuid.optional(),
    condition: z.enum(['NEW', 'USED', 'REFURBISHED']).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export const adminProductQuerySchema = z.strictObject({
    q: z.string().trim().min(1).max(200).optional(),
    categoryId: uuid.optional(),
    brandId: uuid.optional(),
    condition: z.enum(['NEW', 'USED', 'REFURBISHED']).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
});
