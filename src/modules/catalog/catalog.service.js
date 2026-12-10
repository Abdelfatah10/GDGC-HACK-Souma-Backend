import { randomUUID } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import * as catalogRepository from './catalog.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);
const conflict = (message, code) => new AppError(message, 409, code);

const slugify = (value) => value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);

const withSlug = (data, prefix) => ({
    ...data,
    slug: data.slug || slugify(data.name) || `${prefix}-${randomUUID()}`,
});

const buildCategoryTree = (categories) => {
    const nodes = new Map(categories.map((category) => [category.id, { ...category, children: [] }]));
    const roots = [];
    for (const category of categories) {
        const node = nodes.get(category.id);
        const parent = category.parentId ? nodes.get(category.parentId) : null;
        if (parent) parent.children.push(node);
        else roots.push(node);
    }
    return roots;
};

export const listCategories = async () => buildCategoryTree(await catalogRepository.listCategories(false));
export const listCategoryTree = async () => buildCategoryTree(await catalogRepository.listCategories(true));

export const getCategory = async (id) => {
    const category = await catalogRepository.findCategory(id);
    if (!category || !category.isActive) throw notFound('Category not found.', 'CATEGORY_NOT_FOUND');
    return category;
};

export const createCategory = async (data) => {
    if (data.parentId) {
        const parent = await catalogRepository.findCategoryParent(data.parentId);
        if (!parent) throw notFound('Parent category not found.', 'CATEGORY_PARENT_NOT_FOUND');
    }
    try {
        return await catalogRepository.createCategory(withSlug(data, 'category'));
    } catch (error) {
        throw translatePrismaError(error, 'Category');
    }
};

export const updateCategory = async (id, data) => {
    const existing = await catalogRepository.findCategoryParent(id);
    if (!existing) throw notFound('Category not found.', 'CATEGORY_NOT_FOUND');
    if (data.parentId !== undefined) {
        if (data.parentId === id) throw conflict('A category cannot be its own parent.', 'CATEGORY_CYCLE');
        if (data.parentId) {
            let cursorId = data.parentId;
            const visited = new Set([id]);
            while (cursorId) {
                if (visited.has(cursorId)) throw conflict('Category hierarchy would contain a cycle.', 'CATEGORY_CYCLE');
                visited.add(cursorId);
                const cursor = await catalogRepository.findCategoryParent(cursorId);
                if (!cursor) throw notFound('Parent category not found.', 'CATEGORY_PARENT_NOT_FOUND');
                cursorId = cursor.parentId;
            }
        }
    }
    try {
        return await catalogRepository.updateCategory(id, data);
    } catch (error) {
        throw translatePrismaError(error, 'Category');
    }
};

export const deleteCategory = async (id) => {
    if (!await catalogRepository.findCategory(id)) throw notFound('Category not found.', 'CATEGORY_NOT_FOUND');
    try {
        await catalogRepository.deleteCategory(id);
    } catch (error) {
        if (error?.code === 'P2003') throw conflict('Category is in use and cannot be deleted.', 'CATEGORY_IN_USE');
        throw error;
    }
};

export const listBrands = () => catalogRepository.listBrands(false);
export const getBrand = async (id) => {
    const brand = await catalogRepository.findBrand(id);
    if (!brand || !brand.isActive) throw notFound('Brand not found.', 'BRAND_NOT_FOUND');
    return brand;
};
export const createBrand = async (data) => {
    try { return await catalogRepository.createBrand(withSlug(data, 'brand')); }
    catch (error) { throw translatePrismaError(error, 'Brand'); }
};
export const updateBrand = async (id, data) => {
    if (!await catalogRepository.findBrand(id)) throw notFound('Brand not found.', 'BRAND_NOT_FOUND');
    try { return await catalogRepository.updateBrand(id, data); }
    catch (error) { throw translatePrismaError(error, 'Brand'); }
};
export const deleteBrand = async (id) => {
    if (!await catalogRepository.findBrand(id)) throw notFound('Brand not found.', 'BRAND_NOT_FOUND');
    await catalogRepository.deleteBrand(id);
};

export const getProduct = async (id, publicRead = false) => {
    const product = await catalogRepository.findProductById(id);
    if (
        !product
        || (publicRead && (product.status !== 'ACTIVE' || !product.category.isActive))
    ) {
        throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    return product;
};

const buildProductWhere = (query, publicRead) => {
    const where = {};
    if (publicRead) {
        where.status = 'ACTIVE';
        where.category = { isActive: true };
    }
    else if (query.status) where.status = query.status;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.condition) where.condition = query.condition;
    if (query.q) {
        where.OR = [
            { name: { contains: query.q, mode: 'insensitive' } },
            { description: { contains: query.q, mode: 'insensitive' } },
            { variants: { some: { sku: { equals: query.q.toUpperCase() } } } },
            { variants: { some: { barcode: { equals: query.q } } } },
        ];
    }
    return where;
};

export const listProducts = (query, publicRead = true) =>
    catalogRepository.listProducts({ where: buildProductWhere(query, publicRead), page: query.page, limit: query.limit });

export const createProduct = async (data) => {
    const category = await catalogRepository.findCategory(data.categoryId);
    if (!category || !category.isActive) throw notFound('Active category not found.', 'CATEGORY_NOT_FOUND');
    if (data.brandId && !await catalogRepository.findBrand(data.brandId)) throw notFound('Brand not found.', 'BRAND_NOT_FOUND');
    try { return await catalogRepository.createProduct(withSlug(data, 'product')); }
    catch (error) { throw translatePrismaError(error, 'Product'); }
};

export const updateProduct = async (id, data) => {
    if (!await catalogRepository.findProductById(id)) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    if (data.categoryId && !await catalogRepository.findCategory(data.categoryId)) throw notFound('Category not found.', 'CATEGORY_NOT_FOUND');
    if (data.brandId && !await catalogRepository.findBrand(data.brandId)) throw notFound('Brand not found.', 'BRAND_NOT_FOUND');
    try { return await catalogRepository.updateProduct(id, data); }
    catch (error) { throw translatePrismaError(error, 'Product'); }
};

export const updateProductStatus = async (id, status) => {
    if (!await catalogRepository.findProductById(id)) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    return catalogRepository.updateProductStatus(id, status);
};

export const deleteProduct = async (id) => {
    if (!await catalogRepository.findProductById(id)) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    await catalogRepository.updateProductStatus(id, 'ARCHIVED');
};

export const createProductImage = async (productId, data) => {
    if (!await catalogRepository.findProductById(productId)) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    return catalogRepository.createProductImage(productId, data);
};
export const updateProductImage = async (imageId, data) => {
    const image = await catalogRepository.updateProductImage(imageId, data);
    if (!image) throw notFound('Product image not found.', 'PRODUCT_IMAGE_NOT_FOUND');
    return image;
};
export const deleteProductImage = async (imageId) => {
    if (!await catalogRepository.findImage(imageId)) throw notFound('Product image not found.', 'PRODUCT_IMAGE_NOT_FOUND');
    await catalogRepository.deleteProductImage(imageId);
};

export const createVariant = async (productId, data) => {
    if (!await catalogRepository.findProductById(productId)) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    try { return await catalogRepository.createProductVariant(productId, data); }
    catch (error) { throw translatePrismaError(error, 'Variant'); }
};
export const updateVariant = async (variantId, data) => {
    if (!await catalogRepository.findVariant(variantId)) throw notFound('Product variant not found.', 'PRODUCT_VARIANT_NOT_FOUND');
    try { return await catalogRepository.updateProductVariant(variantId, data); }
    catch (error) { throw translatePrismaError(error, 'Variant'); }
};
export const updateVariantAttributes = async (variantId, attributes) => {
    if (!await catalogRepository.findVariant(variantId)) throw notFound('Product variant not found.', 'PRODUCT_VARIANT_NOT_FOUND');
    return catalogRepository.updateVariantAttributes(variantId, attributes);
};
export const deleteVariant = async (variantId) => {
    if (!await catalogRepository.findVariant(variantId)) throw notFound('Product variant not found.', 'PRODUCT_VARIANT_NOT_FOUND');
    try { await catalogRepository.deleteProductVariant(variantId); }
    catch (error) {
        if (error?.code === 'P2003') throw conflict('Variant is in use and cannot be deleted.', 'PRODUCT_VARIANT_IN_USE');
        throw error;
    }
};

function translatePrismaError(error, entity) {
    if (error?.code === 'P2002') {
        const target = error?.meta?.target;
        const field = Array.isArray(target) ? target.join(', ') : String(target || '');
        if (field.includes('slug')) return conflict(`${entity} slug already exists.`, `${entity.toUpperCase()}_SLUG_EXISTS`);
        if (field.includes('sku')) return conflict('Variant SKU already exists.', 'VARIANT_SKU_EXISTS');
        return conflict(`${entity} already exists.`, `${entity.toUpperCase()}_CONFLICT`);
    }
    if (error?.code === 'P2003') return conflict(`${entity} references a missing or protected record.`, `${entity.toUpperCase()}_IN_USE`);
    if (error?.code === 'P2025') return notFound(`${entity} not found.`, `${entity.toUpperCase()}_NOT_FOUND`);
    return error;
}
