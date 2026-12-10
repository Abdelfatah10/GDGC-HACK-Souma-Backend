import { connectToDatabase, disconnectFromDatabase } from '../config/prisma.js';
import prisma from '../config/prisma.js';
import { logger } from '../utils/logger.js';

const categories = [
    { name: 'Electronics', slug: 'electronics', sortOrder: 0 },
    { name: 'Fashion', slug: 'fashion', sortOrder: 1 },
    { name: 'Home & Kitchen', slug: 'home-kitchen', sortOrder: 2 },
    { name: 'Beauty & Personal Care', slug: 'beauty-personal-care', sortOrder: 3 },
    { name: 'Sports & Outdoors', slug: 'sports-outdoors', sortOrder: 4 },
];

const brands = [
    { name: 'Apple', slug: 'apple' },
    { name: 'Samsung', slug: 'samsung' },
    { name: 'Xiaomi', slug: 'xiaomi' },
    { name: 'Sony', slug: 'sony' },
    { name: 'Nike', slug: 'nike' },
    { name: 'Adidas', slug: 'adidas' },
    { name: 'LG', slug: 'lg' },
    { name: 'Lenovo', slug: 'lenovo' },
];

const seedCategories = async () => {
    const result = await prisma.category.createMany({
        data: categories,
        skipDuplicates: true,
    });
    return { created: result.count, skipped: categories.length - result.count };
};

const seedBrands = async () => {
    const result = await prisma.brand.createMany({
        data: brands,
        skipDuplicates: true,
    });
    return { created: result.count, skipped: brands.length - result.count };
};

const main = async () => {
    let exitCode = 0;
    try {
        const target = process.argv[2] ?? 'all';
        if (!['categories', 'brands', 'all'].includes(target)) {
            throw new Error('Choose a seed target: categories, brands, or all.');
        }

        await connectToDatabase();
        const result = {};
        if (target === 'categories' || target === 'all') {
            result.categories = await seedCategories();
        }
        if (target === 'brands' || target === 'all') {
            result.brands = await seedBrands();
        }
        logger.info('Catalog seed completed', result);
    } catch (error) {
        exitCode = 1;
        logger.error('Catalog seed failed', {
            errorName: error?.name || 'Error',
            errorCode: error?.code,
            message: error?.message,
        });
    } finally {
        try {
            await disconnectFromDatabase();
        } catch (error) {
            exitCode = 1;
            logger.error('Catalog seed database disconnect failed', {
                errorName: error?.name || 'Error',
                errorCode: error?.code,
            });
        }
    }
    process.exitCode = exitCode;
};

void main();
