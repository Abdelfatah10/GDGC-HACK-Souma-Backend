import assert from 'node:assert/strict';
import test from 'node:test';
import {
    conversationCreateSchema,
    conversationIdSchema,
    messageCreateSchema,
} from './chat.validator.js';

test('conversation and message inputs reject unknown fields', () => {
    assert.equal(conversationCreateSchema.safeParse({ title: 'Help' }).success, true);
    assert.equal(conversationCreateSchema.safeParse({ title: 'Help', userId: 'spoofed' }).success, false);
    assert.equal(messageCreateSchema.safeParse({ content: 'Question' }).success, true);
    assert.equal(messageCreateSchema.safeParse({ content: 'Question', role: 'ASSISTANT' }).success, false);
});

test('conversation identifiers must be UUIDs', () => {
    assert.equal(conversationIdSchema.safeParse({ conversationId: 'invalid' }).success, false);
});
