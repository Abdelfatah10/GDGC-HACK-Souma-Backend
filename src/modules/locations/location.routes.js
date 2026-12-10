import { Router } from 'express';
import validate from '../../middleware/validate.middleware.js';
import * as locationController from './location.controller.js';
import { wilayaIdSchema } from '../users/user.validator.js';

const router = Router();

router.get('/wilayas', locationController.listWilayas);
router.get(
    '/wilayas/:wilayaId/communes',
    validate(wilayaIdSchema, 'params'),
    locationController.listCommunes,
);

export default router;
