import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as catalogController from './catalog.controller.js';
import {
    adminProductQuerySchema,
    brandIdParamSchema,
    categoryIdParamSchema,
    createBrandSchema,
    createCategorySchema,
    createProductImageSchema,
    createProductSchema,
    createVariantSchema,
    idParamSchema,
    imageIdParamSchema,
    paginationSchema,
    productIdParamSchema,
    productStatusSchema,
    publicProductQuerySchema,
    updateBrandSchema,
    updateCategorySchema,
    updateProductImageSchema,
    updateProductSchema,
    updateVariantAttributesSchema,
    updateVariantSchema,
    variantIdParamSchema,
} from './catalog.validator.js';

const router = Router();
const admin = [authenticate, authorize('ADMIN'), requireTrustedOrigin];

router.get('/categories', catalogController.listCategories);
router.get('/categories/tree', catalogController.listCategoryTree);
router.get('/categories/:id', validate(idParamSchema, 'params'), catalogController.getCategory);
router.post('/categories', ...admin, validate(createCategorySchema), catalogController.createCategory);
router.patch('/categories/:id', ...admin, validate(idParamSchema, 'params'), validate(updateCategorySchema), catalogController.updateCategory);
router.delete('/categories/:id', ...admin, validate(idParamSchema, 'params'), catalogController.deleteCategory);

router.get('/brands', catalogController.listBrands);
router.get('/brands/:id', validate(idParamSchema, 'params'), catalogController.getBrand);
router.post('/brands', ...admin, validate(createBrandSchema), catalogController.createBrand);
router.patch('/brands/:id', ...admin, validate(idParamSchema, 'params'), validate(updateBrandSchema), catalogController.updateBrand);
router.delete('/brands/:id', ...admin, validate(idParamSchema, 'params'), catalogController.deleteBrand);

router.get('/products', validate(publicProductQuerySchema, 'query'), catalogController.listProducts);
router.get('/admin/products', authenticate, authorize('ADMIN'), validate(adminProductQuerySchema, 'query'), catalogController.adminListProducts);
router.get('/admin/products/:id', authenticate, authorize('ADMIN'), validate(idParamSchema, 'params'), catalogController.adminGetProduct);
router.get('/products/:id', validate(idParamSchema, 'params'), catalogController.getProduct);
router.post('/products', ...admin, validate(createProductSchema), catalogController.createProduct);
router.patch('/products/:id', ...admin, validate(idParamSchema, 'params'), validate(updateProductSchema), catalogController.updateProduct);
router.patch('/products/:id/status', ...admin, validate(idParamSchema, 'params'), validate(productStatusSchema), catalogController.updateProductStatus);
router.delete('/products/:id', ...admin, validate(idParamSchema, 'params'), catalogController.deleteProduct);

router.post('/products/:productId/images', ...admin, validate(productIdParamSchema, 'params'), validate(createProductImageSchema), catalogController.createProductImage);
router.patch('/images/:imageId', ...admin, validate(imageIdParamSchema, 'params'), validate(updateProductImageSchema), catalogController.updateProductImage);
router.delete('/images/:imageId', ...admin, validate(imageIdParamSchema, 'params'), catalogController.deleteProductImage);

router.post('/products/:productId/variants', ...admin, validate(productIdParamSchema, 'params'), validate(createVariantSchema), catalogController.createVariant);
router.patch('/variants/:variantId', ...admin, validate(variantIdParamSchema, 'params'), validate(updateVariantSchema), catalogController.updateVariant);
router.patch('/variants/:variantId/attributes', ...admin, validate(variantIdParamSchema, 'params'), validate(updateVariantAttributesSchema), catalogController.updateVariantAttributes);
router.delete('/variants/:variantId', ...admin, validate(variantIdParamSchema, 'params'), catalogController.deleteVariant);

export default router;
