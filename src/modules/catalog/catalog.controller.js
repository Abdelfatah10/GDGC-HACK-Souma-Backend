import { asyncHandler } from '../../utils/asyncHandler.js';
import * as catalogService from './catalog.service.js';

export const listCategories = asyncHandler(async (_req, res) => {
    const categories = await catalogService.listCategories();
    res.status(200).json({ success: true, data: { categories } });
});
export const listCategoryTree = asyncHandler(async (_req, res) => {
    const categories = await catalogService.listCategoryTree();
    res.status(200).json({ success: true, data: { categories } });
});
export const getCategory = asyncHandler(async (req, res) => {
    const category = await catalogService.getCategory(req.validated.params.id);
    res.status(200).json({ success: true, data: { category } });
});
export const createCategory = asyncHandler(async (req, res) => {
    const category = await catalogService.createCategory(req.validated.body);
    res.status(201).json({ success: true, message: 'Category created successfully.', data: { category } });
});
export const updateCategory = asyncHandler(async (req, res) => {
    const category = await catalogService.updateCategory(req.validated.params.id, req.validated.body);
    res.status(200).json({ success: true, message: 'Category updated successfully.', data: { category } });
});
export const deleteCategory = asyncHandler(async (req, res) => {
    await catalogService.deleteCategory(req.validated.params.id);
    res.status(200).json({ success: true, message: 'Category deleted successfully.', data: {} });
});

export const listBrands = asyncHandler(async (_req, res) => {
    const brands = await catalogService.listBrands();
    res.status(200).json({ success: true, data: { brands } });
});
export const getBrand = asyncHandler(async (req, res) => {
    const brand = await catalogService.getBrand(req.validated.params.id);
    res.status(200).json({ success: true, data: { brand } });
});
export const createBrand = asyncHandler(async (req, res) => {
    const brand = await catalogService.createBrand(req.validated.body);
    res.status(201).json({ success: true, message: 'Brand created successfully.', data: { brand } });
});
export const updateBrand = asyncHandler(async (req, res) => {
    const brand = await catalogService.updateBrand(req.validated.params.id, req.validated.body);
    res.status(200).json({ success: true, message: 'Brand updated successfully.', data: { brand } });
});
export const deleteBrand = asyncHandler(async (req, res) => {
    await catalogService.deleteBrand(req.validated.params.id);
    res.status(200).json({ success: true, message: 'Brand deleted successfully.', data: {} });
});

export const listProducts = asyncHandler(async (req, res) => {
    const result = await catalogService.listProducts(req.validated.query, true);
    res.status(200).json({ success: true, data: { products: result.items }, meta: { pagination: { page: result.page, limit: result.limit, total: result.total } } });
});
export const adminListProducts = asyncHandler(async (req, res) => {
    const result = await catalogService.listProducts(req.validated.query, false);
    res.status(200).json({ success: true, data: { products: result.items }, meta: { pagination: { page: result.page, limit: result.limit, total: result.total } } });
});
export const getProduct = asyncHandler(async (req, res) => {
    const product = await catalogService.getProduct(req.validated.params.id, true);
    res.status(200).json({ success: true, data: { product } });
});
export const adminGetProduct = asyncHandler(async (req, res) => {
    const product = await catalogService.getProduct(req.validated.params.id, false);
    res.status(200).json({ success: true, data: { product } });
});
export const createProduct = asyncHandler(async (req, res) => {
    const product = await catalogService.createProduct(req.validated.body);
    res.status(201).json({ success: true, message: 'Product created successfully.', data: { product } });
});
export const updateProduct = asyncHandler(async (req, res) => {
    const product = await catalogService.updateProduct(req.validated.params.id, req.validated.body);
    res.status(200).json({ success: true, message: 'Product updated successfully.', data: { product } });
});
export const updateProductStatus = asyncHandler(async (req, res) => {
    const product = await catalogService.updateProductStatus(req.validated.params.id, req.validated.body.status);
    res.status(200).json({ success: true, message: 'Product status updated successfully.', data: { product } });
});
export const deleteProduct = asyncHandler(async (req, res) => {
    await catalogService.deleteProduct(req.validated.params.id);
    res.status(200).json({ success: true, message: 'Product deleted successfully.', data: {} });
});

export const createProductImage = asyncHandler(async (req, res) => {
    const image = await catalogService.createProductImage(req.validated.params.productId, req.validated.body);
    res.status(201).json({ success: true, message: 'Product image created successfully.', data: { image } });
});
export const updateProductImage = asyncHandler(async (req, res) => {
    const image = await catalogService.updateProductImage(req.validated.params.imageId, req.validated.body);
    res.status(200).json({ success: true, message: 'Product image updated successfully.', data: { image } });
});
export const deleteProductImage = asyncHandler(async (req, res) => {
    await catalogService.deleteProductImage(req.validated.params.imageId);
    res.status(200).json({ success: true, message: 'Product image deleted successfully.', data: {} });
});

export const createVariant = asyncHandler(async (req, res) => {
    const variant = await catalogService.createVariant(req.validated.params.productId, req.validated.body);
    res.status(201).json({ success: true, message: 'Product variant created successfully.', data: { variant } });
});
export const updateVariant = asyncHandler(async (req, res) => {
    const variant = await catalogService.updateVariant(req.validated.params.variantId, req.validated.body);
    res.status(200).json({ success: true, message: 'Product variant updated successfully.', data: { variant } });
});
export const updateVariantAttributes = asyncHandler(async (req, res) => {
    const variant = await catalogService.updateVariantAttributes(req.validated.params.variantId, req.validated.body.attributes);
    res.status(200).json({ success: true, message: 'Variant attributes updated successfully.', data: { variant } });
});
export const deleteVariant = asyncHandler(async (req, res) => {
    await catalogService.deleteVariant(req.validated.params.variantId);
    res.status(200).json({ success: true, message: 'Product variant deleted successfully.', data: {} });
});
