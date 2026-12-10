import { asyncHandler } from '../../utils/asyncHandler.js';
import * as chatService from './chat.service.js';

export const createConversation = asyncHandler(async (req, res) => {
    const conversation = await chatService.createConversation(req.user.id, req.validated.body);
    res.status(201).json({ success: true, data: { conversation } });
});

export const listConversations = asyncHandler(async (req, res) => {
    const result = await chatService.listConversations(req.user.id, req.validated.query);
    res.status(200).json({
        success: true,
        data: { conversations: result.conversations },
        pagination: { total: result.total, page: result.page, limit: result.limit },
    });
});

export const getConversation = asyncHandler(async (req, res) => {
    const conversation = await chatService.getConversation(
        req.user.id,
        req.validated.params.conversationId,
    );
    res.status(200).json({ success: true, data: { conversation } });
});

export const listMessages = asyncHandler(async (req, res) => {
    const result = await chatService.listMessages(
        req.user.id,
        req.validated.params.conversationId,
        req.validated.query,
    );
    res.status(200).json({
        success: true,
        data: { messages: result.messages },
        pagination: { total: result.total, page: result.page, limit: result.limit },
    });
});

export const sendMessage = asyncHandler(async (req, res) => {
    const result = await chatService.sendMessage(
        req.user.id,
        req.validated.params.conversationId,
        req.validated.body.content,
    );
    res.status(201).json({ success: true, data: result });
});
