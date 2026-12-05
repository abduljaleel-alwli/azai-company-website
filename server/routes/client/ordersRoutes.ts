
import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.js';
import { ordersGuard } from '../../middlewares/client/ordersGuard.js';
import { getMyOrders, cancelOrder } from '../../controllers/client/ordersController.js';

const router = Router();
router.use(authenticateToken);
router.use(ordersGuard as any);

router.get('/my', getMyOrders as any);
router.put('/:id/cancel', cancelOrder as any);

export default router;
