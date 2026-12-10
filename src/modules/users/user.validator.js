import { z } from 'zod';

const addressFields = {
    label: z.string().trim().min(1).max(60).nullable().optional(),
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(7).max(24),
    communeId: z.coerce.number().int().positive(),
    street: z.string().trim().min(1).max(240).nullable().optional(),
    postalCode: z.string().trim().min(1).max(20).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    isDefault: z.boolean().optional(),
};

export const profileUpdateSchema = z.strictObject({
    fullName: z.string().trim().min(2).max(120).optional(),
    avatar: z.url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol))
        .nullable()
        .optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update.',
});

export const createAddressSchema = z.strictObject(addressFields);

export const updateAddressSchema = z.strictObject({
    label: addressFields.label,
    fullName: addressFields.fullName.optional(),
    phone: addressFields.phone.optional(),
    communeId: addressFields.communeId.optional(),
    street: addressFields.street,
    postalCode: addressFields.postalCode,
    latitude: addressFields.latitude,
    longitude: addressFields.longitude,
    isDefault: addressFields.isDefault,
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one address field to update.',
});

export const addressIdSchema = z.strictObject({
    addressId: z.uuid(),
});

export const notificationPreferencesSchema = z.strictObject({
    pushEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    dealsEnabled: z.boolean().optional(),
    priceDropsEnabled: z.boolean().optional(),
    orderUpdatesEnabled: z.boolean().optional(),
    aiRecommendationsEnabled: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one notification preference to update.',
});

export const wilayaIdSchema = z.strictObject({
    wilayaId: z.coerce.number().int().positive(),
});
