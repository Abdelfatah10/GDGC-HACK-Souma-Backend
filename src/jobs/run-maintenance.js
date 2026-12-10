import { connectToDatabase, disconnectFromDatabase } from '../config/prisma.js';
import { logger } from '../utils/logger.js';
import { runMaintenanceJob } from './maintenance.job.js';

const main = async () => {
    let exitCode = 0;
    try {
        await connectToDatabase();
        const result = await runMaintenanceJob();
        logger.info('Scheduled maintenance job completed', result);
    } catch (error) {
        exitCode = 1;
        logger.error('Scheduled maintenance job failed', {
            errorName: error?.name || 'Error',
            errorCode: error?.code,
        });
    } finally {
        try {
            await disconnectFromDatabase();
        } catch (error) {
            exitCode = 1;
            logger.error('Scheduled maintenance database disconnect failed', {
                errorName: error?.name || 'Error',
                errorCode: error?.code,
            });
        }
    }
    process.exitCode = exitCode;
};

void main();
