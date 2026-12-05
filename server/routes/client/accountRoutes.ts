
import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.js';
import { validateRequest } from '../../middlewares/validate.js';
import { updateProfileSchema, changePasswordSchema, updateAvatarSchema } from '../../../shared/validations.js';
import { accountGuard } from '../../middlewares/client/accountGuard.js';
import { updateProfile, updatePassword, updateAvatar } from '../../controllers/client/accountController.js';

const router = Router();
router.use(authenticateToken);
router.use(accountGuard as any);

router.put('/profile', validateRequest(updateProfileSchema) as any, updateProfile as any);
router.put('/password', validateRequest(changePasswordSchema) as any, updatePassword as any);
router.put('/avatar', validateRequest(updateAvatarSchema) as any, updateAvatar as any);

export default router;
