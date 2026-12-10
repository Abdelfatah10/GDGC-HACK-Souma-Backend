import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../../utils/AppError.js';
import { GEMINI_CHAT_TOOLS } from './ai.tools.js';
import { createGeminiProvider } from './gemini.provider.js';

const response = (body, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
});

test('Gemini provider sends chat to the configured model and maps usage metadata', async () => {
    let request;
    const provider = createGeminiProvider({
        apiKey: 'test-gemini-key',
        model: 'gemini-test',
        tools: [],
        fetchImpl: async (url, options) => {
            request = { url, options };
            return response({
                candidates: [{
                    content: { role: 'model', parts: [{ text: 'Hello from Gemini.' }] },
                }],
                modelVersion: 'gemini-test-version',
                usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 4 },
            });
        },
    });

    const result = await provider.generate({
        task: 'chat',
        input: {
            messages: [
                { role: 'user', content: 'Hello' },
                { role: 'assistant', content: 'Hi there' },
            ],
        },
    });

    assert.equal(request.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
    assert.equal(request.options.headers['x-goog-api-key'], 'test-gemini-key');
    assert.deepEqual(JSON.parse(request.options.body).contents.map(({ role }) => role), ['user', 'model']);
    assert.equal(result.content, 'Hello from Gemini.');
    assert.deepEqual(result.usage, {
        model: 'gemini-test-version',
        inputTokens: 12,
        outputTokens: 4,
    });
});

test('Gemini provider executes allowed functions and returns their results to the model', async () => {
    const requests = [];
    const provider = createGeminiProvider({
        apiKey: 'test-gemini-key',
        model: 'gemini-test',
        tools: GEMINI_CHAT_TOOLS,
        executeFunction: async (name, args) => {
            assert.equal(name, 'search_catalog_products');
            assert.deepEqual(args, { query: 'laptop' });
            return [{ name: 'Example laptop', prices: [100] }];
        },
        fetchImpl: async (_url, options) => {
            const body = JSON.parse(options.body);
            requests.push(body);
            if (requests.length === 1) {
                return response({
                    candidates: [{
                        content: {
                            role: 'model',
                            parts: [{
                                functionCall: {
                                    name: 'search_catalog_products',
                                    args: { query: 'laptop' },
                                },
                            }],
                        },
                    }],
                    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3 },
                });
            }
            return response({
                candidates: [{
                    content: { role: 'model', parts: [{ text: 'I found an example laptop.' }] },
                }],
                modelVersion: 'gemini-test-version',
                usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 5 },
            });
        },
    });

    const result = await provider.generate({
        task: 'chat',
        input: { messages: [{ role: 'user', content: 'Find me a laptop' }] },
    });

    assert.equal(requests.length, 2);
    assert.deepEqual(requests[1].contents[2], {
        role: 'user',
        parts: [{
            functionResponse: {
                name: 'search_catalog_products',
                response: { result: [{ name: 'Example laptop', prices: [100] }] },
            },
        }],
    });
    assert.equal(result.content, 'I found an example laptop.');
    assert.deepEqual(result.usage, {
        model: 'gemini-test-version',
        inputTokens: 25,
        outputTokens: 8,
    });
});

test('Gemini provider reports authentication errors without exposing the API key', async () => {
    const provider = createGeminiProvider({
        apiKey: 'test-gemini-key',
        model: 'gemini-test',
        tools: [],
        fetchImpl: async () => response({}, 403),
    });

    await assert.rejects(
        provider.generate({
            task: 'chat',
            input: { messages: [{ role: 'user', content: 'Hello' }] },
        }),
        (error) => error instanceof AppError
            && error.code === 'AI_PROVIDER_AUTH_FAILED'
            && !error.message.includes('test-gemini-key'),
    );
});
