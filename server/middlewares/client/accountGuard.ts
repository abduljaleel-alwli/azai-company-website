
import { Request, Response, NextFunction } from 'express';

export const accountGuard = (req: any, res: Response, next: NextFunction) => {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized: Account access requires valid token.' });
  
  const requireVerification = process.env.REQUIRE_EMAIL_VERIFICATION !== 'false';
  if (requireVerification && !req.user.isEmailVerified && req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'يرجى تأكيد بريدك الإلكتروني أولاً للوصول إلى تفاصيل الحساب.',
      isEmailUnverified: true,
      code: 'EMAIL_NOT_VERIFIED'
    });
  }

  next();
};
