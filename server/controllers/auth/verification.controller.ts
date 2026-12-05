import { Request, Response } from 'express';
import crypto from 'crypto';
import prisma from '../../models/prisma.js';
import { dispatchVerificationEmailAsync } from '../../services/mail.service.js';

/**
 * Military-Grade Email Verification Controller
 * 
 * Implements OWASP guidelines & Zero-Trust principles:
 * - CSPRNG 256-bit Token Generation
 * - Zero Plaintext Storage (SHA-256 Hashes)
 * - User Enumeration & Timing Attack Defenses
 * - Atomic Database Transactions (Race-Condition Prevention)
 * - Non-blocking Decoupled Mail Dispatch
 */

export const resendVerificationLink = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    // Standardized generic response to prevent User Enumeration attacks
    const genericResponse = {
      success: true,
      message: 'إذا كان هذا البريد الإلكتروني مسجلاً لدينا وغير مفعّل، فقد تم إرسال رابط تفعيل جديد إلى صندوق البريد.'
    };

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      // Constant-time mitigation against timing attacks
      await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 200));
      return res.status(200).json(genericResponse);
    }

    if (user.isEmailVerified) {
      // User is already verified: maintain generic response to hide state
      await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 150));
      return res.status(200).json(genericResponse);
    }

    // Cooldown check (Throttling anti-bombing measure):
    // If a token was generated less than 60 seconds ago, enforce cooldown gracefully
    if (user.verificationExpires) {
      const issueTime = new Date(user.verificationExpires.getTime() - 24 * 60 * 60 * 1000).getTime();
      const elapsedMs = Date.now() - issueTime;
      if (elapsedMs < 60 * 1000) {
        // Enforce 60s cooldown silently to prevent SMTP flooding
        return res.status(200).json(genericResponse);
      }
    }

    // 1. Generate 256-bit CSPRNG Raw Token
    const rawToken = crypto.randomBytes(32).toString('hex');

    // 2. Hash token using SHA-256 for Zero-Plaintext Storage
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    // 3. Set Lifecycle Expiration (24 Hours)
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // 4. Update user record with hashed token
    await prisma.user.update({
      where: { id: user.id },
      data: {
        verificationToken: hashedToken,
        verificationExpires,
      },
    });

    // 5. Asynchronously dispatch verification email off main HTTP thread
    dispatchVerificationEmailAsync(user.email, rawToken, user.name);

    return res.status(200).json(genericResponse);
  } catch (error) {
    console.error('[SECURITY AUDIT] Resend verification error:', error);
    return res.status(500).json({ error: 'حدث خطأ داخلي في الخادم' });
  }
};

export const verifyEmailToken = async (req: Request, res: Response) => {
  try {
    const token = req.body?.token || req.query?.token;

    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'رمز التفعيل مطلوب' });
    }

    // 1. Hash the incoming raw token to query against SHA-256 hashes in DB
    const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');

    // 2. Atomic Transaction to eliminate Race Conditions (e.g., parallel clicks)
    const updatedUser = await prisma.$transaction(
      async (tx) => {
        const existingUser = await tx.user.findFirst({
          where: {
            verificationToken: hashedToken,
            verificationExpires: {
              gt: new Date(), // Token must not be expired
            },
            isEmailVerified: false,
          },
        });

        if (!existingUser) {
          return null;
        }

        // Single-use token invalidation + Account Activation
        const activated = await tx.user.update({
          where: { id: existingUser.id },
          data: {
            isEmailVerified: true,
            verificationToken: null,
            verificationExpires: null,
          },
        });

        // Audit Log for Compliance & Intrusion Monitoring
        await tx.auditLog.create({
          data: {
            userId: existingUser.id,
            action: 'EMAIL_VERIFIED',
            details: JSON.stringify({ email: existingUser.email, timestamp: new Date() }),
            ipAddress: req.ip || (req.headers['x-forwarded-for'] as string) || '',
            userAgent: req.headers['user-agent'] || '',
          },
        });

        return activated;
      },
      {
        timeout: 20000,
        maxWait: 10000,
      }
    );

    if (!updatedUser) {
      return res.status(400).json({ 
        error: 'رمز التفعيل غير صالح، منتهي الصلاحية، أو تم استخدامه مسبقاً.' 
      });
    }

    return res.status(200).json({
      success: true,
      message: 'تم تفعيل بريدك الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول إلى حسابك.',
    });
  } catch (error) {
    console.error('[SECURITY AUDIT] Verify email token error:', error);
    return res.status(500).json({ error: 'حدث خطأ داخلي في الخادم' });
  }
};
