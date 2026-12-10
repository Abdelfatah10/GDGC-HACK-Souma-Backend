import { z } from 'zod';

const uuid = z.uuid();

export const conversationCreateSchema = z.strictObject({
    title: z.string().trim().min(1).max(200).nullable().optional(),
});

export const conversationIdSchema = z.strictObject({ conversationId: uuid });

export const conversationListSchema = z.strictObject({
    page: z.coerce.number().int().positive().max(100000).optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(50),
});

export const messageCreateSchema = z.strictObject({
    content: z.string().trim().min(1).max(10000),
});

export const messageListSchema = z.strictObject({
    page: z.coerce.number().int().positive().max(100000).optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(50),
});
