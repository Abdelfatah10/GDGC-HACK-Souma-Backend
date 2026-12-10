import prisma from '../../config/prisma.js';

const categorySelect = {
    id: true, name: true, slug: true, description: true, image: true,
    isActive: true, sortOrder: true, parentId: true, createdAt: true, updatedAt: true,
};

const brandSelect = {
    id: true, name: true, slug: true, logo: true, isActive: true, createdAt: true,
};

const productInclude = {
    category: { select: { id: true, name: true, slug: true } },
    brand: { select: { id: true, name: true, slug: true, logo: true } },
    images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] },
    variants: { orderBy: [{ createdAt: 'asc' }] },
};

export const listCategories = (includeInactive = true) => prisma.category.findMany({
    where: includeInactive ? undefined : { isActive: true },
    select: categorySelect,
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
});

export const findCategory = (id) => prisma.category.findUnique({
    where: { id }, select: { ...categorySelect, children: { select: categorySelect } },
});

export const findCategoryParent = (id) => prisma.category.findUnique({
    where: { id }, select: { id: true, parentId: true },
});

export const createCategory = (data) => prisma.category.create({ data, select: categorySelect });
export const updateCategory = (id, data) => prisma.category.update({ where: { id }, data, select: categorySelect });
export const deleteCategory = (id) => prisma.category.delete({ where: { id } });

export const listBrands = (includeInactive = true) => prisma.brand.findMany({
    where: includeInactive ? undefined : { isActive: true },
    select: brandSelect,
    orderBy: { name: 'asc' },
});
export const findBrand = (id) => prisma.brand.findUnique({ where: { id }, select: brandSelect });
export const createBrand = (data) => prisma.brand.create({ data, select: brandSelect });
export const updateBrand = (id, data) => prisma.brand.update({ where: { id }, data, select: brandSelect });
export const deleteBrand = (id) => prisma.brand.delete({ where: { id } });

export const findProductById = (id) => prisma.product.findUnique({
    where: { id }, include: productInclude,
});
export const findProductBySlug = (slug) => prisma.product.findUnique({
    where: { slug }, include: productInclude,
});

export const listProducts = async ({ where, page, limit }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
        prisma.product.findMany({ where, include: productInclude, skip, take: limit, orderBy: { createdAt: 'desc' } }),
        prisma.product.count({ where }),
    ]);
    return { items, total, page, limit };
};

export const createProduct = (data) => prisma.product.create({ data, include: productInclude });
export const updateProduct = (id, data) => prisma.product.update({ where: { id }, data, include: productInclude });
export const updateProductStatus = (id, status) => prisma.product.update({ where: { id }, data: { status }, include: productInclude });
export const deleteProduct = (id) => prisma.product.delete({ where: { id } });

export const findImage = (id) => prisma.productImage.findUnique({
    where: { id }, select: { id: true, productId: true, url: true, alt: true, sortOrder: true, isPrimary: true },
});
export const createProductImage = (productId, data) => prisma.$transaction(async (tx) => {
    if (data.isPrimary === true) {
        await tx.productImage.updateMany({ where: { productId }, data: { isPrimary: false } });
    } else {
        const count = await tx.productImage.count({ where: { productId } });
        if (count === 0) data = { ...data, isPrimary: true };
    }
    return tx.productImage.create({ data: { ...data, productId } });
});
export const updateProductImage = async (id, data) => prisma.$transaction(async (tx) => {
    const image = await tx.productImage.findUnique({ where: { id }, select: { productId: true } });
    if (!image) return null;
    if (data.isPrimary === true) {
        await tx.productImage.updateMany({ where: { productId: image.productId, id: { not: id } }, data: { isPrimary: false } });
    }
    return tx.productImage.update({ where: { id }, data });
});
export const deleteProductImage = (id) => prisma.productImage.delete({ where: { id } });

export const findVariant = (id) => prisma.productVariant.findUnique({
    where: { id }, select: { id: true, productId: true, name: true, sku: true, barcode: true, attributes: true, isActive: true },
});
export const createProductVariant = (productId, data) => prisma.productVariant.create({ data: { ...data, productId } });
export const updateProductVariant = (id, data) => prisma.productVariant.update({ where: { id }, data });
export const updateVariantAttributes = (id, attributes) => prisma.productVariant.update({ where: { id }, data: { attributes } });
export const deleteProductVariant = (id) => prisma.productVariant.delete({ where: { id } });
