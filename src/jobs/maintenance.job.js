import prisma from '../config/prisma.js';
import { processBillingTransitions } from '../modules/billing/billing.service.js';
import { expireReservations } from '../modules/shopping/shopping.service.js';

export const runMaintenanceJob = async (now = new Date()) => {
    const [
        expiredReservations,
        expiredDeals,
        startedCampaigns,
        completedCampaigns,
        expiredSubscriptionsAndInvoices,
        expiredRecommendations,
        deletedTokens,
    ] = await Promise.all([
        expireReservations(prisma, now),
        prisma.deal.updateMany({
            where: {
                status: { in: ['ACTIVE', 'PAUSED'] },
                endAt: { lte: now },
            },
            data: { status: 'EXPIRED' },
        }),
        prisma.campaign.updateMany({
            where: {
                status: 'SCHEDULED',
                startAt: { lte: now },
                endAt: { gt: now },
            },
            data: { status: 'ACTIVE' },
        }),
        prisma.campaign.updateMany({
            where: {
                status: { in: ['SCHEDULED', 'ACTIVE'] },
                endAt: { lte: now },
            },
            data: { status: 'COMPLETED' },
        }),
        processBillingTransitions(now),
        prisma.aIRecommendation.updateMany({
            where: {
                status: { in: ['PENDING', 'APPROVED'] },
                expiresAt: { lte: now },
            },
            data: { status: 'EXPIRED' },
        }),
        prisma.token.deleteMany({
            where: { expiresAt: { lte: now } },
        }),
    ]);

    return {
        expiredReservations,
        expiredDeals: expiredDeals.count,
        startedCampaigns: startedCampaigns.count,
        completedCampaigns: completedCampaigns.count,
        expiredSubscriptionsAndInvoices,
        expiredRecommendations: expiredRecommendations.count,
        deletedTokens: deletedTokens.count,
    };
};

export default runMaintenanceJob;
