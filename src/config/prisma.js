import { PrismaClient } from '../generated/prisma/index.js';
import { logger } from '../utils/logger.js';

const prisma = new PrismaClient({
    errorFormat: 'minimal',
});

export const connectToDatabase = async () => {
    await prisma.$connect();
    logger.info('Database connection established');
};

export const disconnectFromDatabase = async () => {
    await prisma.$disconnect();
    logger.info('Database connection closed');
};

export const checkDatabaseConnection = async () => {
    await prisma.$queryRaw`SELECT 1`;
};

export default prisma;
