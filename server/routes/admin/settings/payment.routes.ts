import { Router } from 'express';
import { getPaymentSettings, updatePaymentSettings } from '../../../controllers/admin/settings/payment.controller.js';
import { requireSudoMode } from '../../../middlewares/sudo.js';

const router = Router();

router.get('/', getPaymentSettings);
router.patch('/', requireSudoMode, updatePaymentSettings);

export default router;
