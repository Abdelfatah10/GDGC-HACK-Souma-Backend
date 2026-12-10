import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as chatController from './chat.controller.js';
import {
    conversationCreateSchema,
    conversationIdSchema,
    conversationListSchema,
    messageCreateSchema,
    messageListSchema,
} from './chat.validator.js';

const router = Router();

router.use(authenticate);
router.post('/conversations', requireTrustedOrigin, validate(conversationCreateSchema), chatController.createConversation);
router.get('/conversations', validate(conversationListSchema, 'query'), chatController.listConversations);
router.get('/conversations/:conversationId', validate(conversationIdSchema, 'params'), chatController.getConversation);
router.get(
    '/conversations/:conversationId/messages',
    validate(conversationIdSchema, 'params'),
    validate(messageListSchema, 'query'),
    chatController.listMessages,
);
router.post(
    '/conversations/:conversationId/messages',
    requireTrustedOrigin,
    validate(conversationIdSchema, 'params'),
    validate(messageCreateSchema),
    chatController.sendMessage,
);

export default router;
