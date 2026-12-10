import { connectToDatabase, disconnectFromDatabase } from '../config/prisma.js';
import { createDefaultAdmin } from '../services/default-admin.service.js';
import { logger } from '../utils/logger.js';

const main = async () => {
    let exitCode = 0;
    try {
        await connectToDatabase();
        const result = await createDefaultAdmin();
        if (result.status === 'not_configured') {
            throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the backend environment before running this script.');
        }
        logger.info('Default admin setup completed', result);
    } catch (error) {
        exitCode = 1;
        logger.error('Default admin setup failed', {
            errorName: error?.name || 'Error',
            errorCode: error?.code,
            message: error?.message,
        });
    } finally {
        try {
            await disconnectFromDatabase();
        } catch (error) {
            exitCode = 1;
            logger.error('Default admin database disconnect failed', {
                errorName: error?.name || 'Error',
                errorCode: error?.code,
            });
        }
    }
    process.exitCode = exitCode;
};

void main();
