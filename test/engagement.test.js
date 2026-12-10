import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createReviewSchema,
    createWatchlistSchema,
    favoriteSchema,
    moderateReviewSchema,
    notificationQuerySchema,
} from '../src/modules/engagement/engagement.validator.js';
import { createNotification } from '../src/modules/engagement/engagement.repository.js';

const uuid = '3b6f4a8f-96c8-4efb-8b5a-2ea385cd44a5';

test('favorite input is strict and requires a UUID product id', () => {
    assert.equal(favoriteSchema.safeParse({ productId: uuid }).success, true);
    assert.equal(favoriteSchema.safeParse({ productId: 'not-a-uuid' }).success, false);
    assert.equal(favoriteSchema.safeParse({ productId: uuid, userId: uuid }).success, false);
});

test('watchlist requires exactly one target and validates optional target price', () => {
    assert.equal(createWatchlistSchema.safeParse({ productId: uuid, targetPrice: '12.50' }).success, true);
    assert.equal(createWatchlistSchema.safeParse({}).success, false);
    assert.equal(createWatchlistSchema.safeParse({ productId: uuid, variantId: uuid }).success, false);
    assert.equal(createWatchlistSchema.safeParse({ categoryId: uuid, targetPrice: 0 }).success, false);
    assert.equal(createWatchlistSchema.safeParse({ productId: uuid, targetPrice: 1.239 }).success, false);
});

test('review and moderation inputs enforce the rating scale and rejection reason', () => {
    assert.equal(createReviewSchema.safeParse({ storeId: uuid, rating: 5 }).success, true);
    assert.equal(createReviewSchema.safeParse({ storeId: uuid, rating: 6 }).success, false);
    assert.equal(createReviewSchema.safeParse({ storeId: uuid, rating: 4, status: 'APPROVED' }).success, false);
    assert.equal(moderateReviewSchema.safeParse({ status: 'REJECTED' }).success, false);
    assert.equal(moderateReviewSchema.safeParse({ status: 'REJECTED', reason: 'Not relevant' }).success, true);
});

test('notification query accepts only bounded pagination and explicit unread filters', () => {
    assert.deepEqual(notificationQuerySchema.parse({ page: '2', limit: '25', unreadOnly: 'true' }), {
        page: 2,
        limit: 25,
        unreadOnly: true,
    });
    assert.equal(notificationQuerySchema.safeParse({ limit: '101' }).success, false);
    assert.equal(notificationQuerySchema.safeParse({ unreadOnly: 'yes' }).success, false);
    assert.equal(notificationQuerySchema.safeParse({ extra: true }).success, false);
});

test('marketing notification helper suppresses opted-out categories', async () => {
    let created = false;
    const database = {
        notificationPreference: {
            findUnique: async () => ({ dealsEnabled: false }),
        },
        notification: {
            create: async () => {
                created = true;
                return { id: uuid };
            },
        },
    };

    const result = await createNotification({
        userId: uuid,
        type: 'NEW_DEAL',
        title: 'New deal',
        message: 'A new deal is available.',
    }, database);

    assert.equal(result, null);
    assert.equal(created, false);
});

test('marketing notification helper honors opted-in categories and creates the notification', async () => {
    let createdData;
    const database = {
        notificationPreference: {
            findUnique: async () => ({ priceDropsEnabled: true }),
        },
        notification: {
            create: async ({ data }) => {
                createdData = data;
                return { id: uuid, ...data };
            },
        },
    };

    const result = await createNotification({
        userId: uuid,
        type: 'PRICE_DROP',
        title: 'Target price reached',
        message: 'Price alert.',
        data: { watchlistId: uuid },
    }, database);

    assert.equal(result.id, uuid);
    assert.equal(createdData.userId, uuid);
    assert.equal(createdData.data.watchlistId, uuid);
});
