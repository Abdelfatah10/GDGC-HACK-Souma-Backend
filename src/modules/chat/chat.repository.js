import prisma from '../../config/prisma.js';

export const createConversation = (userId, title) => prisma.chatConversation.create({
    data: { userId, title },
});

export const listConversations = (userId, { page, limit }) => prisma.chatConversation.findMany({
    where: { userId },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});

export const countConversations = (userId) => prisma.chatConversation.count({ where: { userId } });

export const findConversation = (conversationId, userId) => prisma.chatConversation.findFirst({
    where: { id: conversationId, userId },
    include: {
        messages: {
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: 100,
        },
    },
});

export const listMessages = (conversationId, { page, limit }) => prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});

export const countMessages = (conversationId) => prisma.chatMessage.count({ where: { conversationId } });

export const findMerchantId = async (userId) => {
    const merchant = await prisma.merchant.findUnique({
        where: { userId },
        select: { id: true },
    });
    return merchant?.id ?? null;
};

export const saveMessageExchange = ({ conversationId, userContent, assistantContent }) => (
    prisma.$transaction(async (tx) => {
        const [userMessage, assistantMessage] = await Promise.all([
            tx.chatMessage.create({
                data: { conversationId, role: 'USER', content: userContent },
            }),
            tx.chatMessage.create({
                data: { conversationId, role: 'ASSISTANT', content: assistantContent },
            }),
        ]);
        await tx.chatConversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
        });
        return { userMessage, assistantMessage };
    })
);
