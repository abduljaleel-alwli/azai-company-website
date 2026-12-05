import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../../models/prisma.js';
import { sendPasswordResetEmail } from '../../services/mail.service.js';

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    // We do NOT reveal if the email exists. Always return the same response.
    const genericResponse = 'إذا كان هذا البريد الإلكتروني مسجلاً لدينا، فقد تم إرسال رابط إعادة التعيين إليه.';

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Intentionally delay to mitigate timing attacks (simulating bcrypt/DB time)
      await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 200));
      return res.status(200).json({ message: genericResponse });
    }

    // 1. Generate a CSPRNG token (raw token to send to user)
    const rawToken = crypto.randomBytes(32).toString('hex');
    
    // 2. Hash the token before storing it in the database
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    
    // 3. Set strict expiration time (15 minutes)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // 4. Update the user record
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: expiresAt,
      },
    });

    // 5. Dispatch email
    await sendPasswordResetEmail(user.email, rawToken);

    return res.status(200).json({ message: genericResponse });
  } catch (error) {
    console.error('Forgot password error:', error);
    // Generic error to avoid data leakage
    return res.status(500).json({ error: 'حدث خطأ داخلي في الخادم' });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ error: 'الرمز وكلمة المرور مطلوبان' });
    }

    // 1. Hash the provided token to match it against the DB
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // 2. Find user with the matching hashed token and check expiration
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: {
          gt: new Date(), // Must be strictly greater than current time
        },
      },
    });

    if (!user) {
      return res.status(400).json({ error: 'الرمز غير صالح أو منتهي الصلاحية' });
    }

    // 3. Hash the new password securely
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 4. Update the user password and instantly invalidate the token
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    return res.status(200).json({ message: 'تمت إعادة تعيين كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'حدث خطأ داخلي في الخادم' });
  }
};
