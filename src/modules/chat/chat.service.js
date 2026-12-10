import { AppError } from '../../utils/AppError.js';
import { recordMerchantAIUsage } from '../ai/ai.service.js';
import { isReliableUsage } from '../ai/ai.rules.js';
import * as chatRepository from './chat.repository.js';
import { getAIProvider } from '../ai/ai.provider.js';

const conversationNotFound = () => new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
const unavailable = () => new AppError(
    'Chat generation is unavailable because no supported AI provider is configured.',
    503,
    'AI_PROVIDER_UNAVAILABLE',
);

export const createConversation = (userId, data) => (
    chatRepository.createConversation(userId, data.title ?? null)
);

export const listConversations = async (userId, pagination) => {
    const [conversations, total] = await Promise.all([
        chatRepository.listConversations(userId, pagination),
        chatRepository.countConversations(userId),
    ]);
    return { conversations, total, ...pagination };
};

export const getConversation = async (userId, conversationId) => {
    const conversation = await chatRepository.findConversation(conversationId, userId);
    if (!conversation) throw conversationNotFound();
    return conversation;
};

export const listMessages = async (userId, conversationId, pagination) => {
    const conversation = await chatRepository.findConversation(conversationId, userId);
    if (!conversation) throw conversationNotFound();
    const [messages, total] = await Promise.all([
        chatRepository.listMessages(conversationId, pagination),
        chatRepository.countMessages(conversationId),
    ]);
    return { messages: messages.reverse(), total, ...pagination };
};

export const sendMessage = async (userId, conversationId, content) => {
    const conversation = await chatRepository.findConversation(conversationId, userId);
    if (!conversation) throw conversationNotFound();

    const provider = getAIProvider();
    if (!provider) throw unavailable();

    const result = await provider.generate({
        task: 'chat',
        input: {
            messages: [
                ...conversation.messages.map(({ role, content: messageContent }) => ({
                    role: role.toLowerCase(),
                    content: messageContent,
                })),
                { role: 'user', content },
            ],
        },
    });
    if (typeof result?.content !== 'string' || !result.content.trim()) {
        throw new AppError('AI generation returned an invalid response.', 502, 'AI_PROVIDER_INVALID_RESPONSE');
    }

    if (isReliableUsage(result.usage)) {
        const merchantId = await chatRepository.findMerchantId(userId);
        if (merchantId) await recordMerchantAIUsage(merchantId, result.usage);
    }

    return chatRepository.saveMessageExchange({
        conversationId,
        userContent: content,
        assistantContent: result.content.trim(),
    });
};
