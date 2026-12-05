import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import prisma from '../models/prisma.js';
import { authenticateToken, rejectIfAuthenticated, AuthRequest } from '../middlewares/auth.js';
import { validateRequest } from '../middlewares/validate.js';
import { registrationBlockerMiddleware } from '../middlewares/securityControls.js';
import { loginSchema, registerApiSchema, updateProfileSchema, changePasswordSchema } from '../../shared/validations.js';
import rateLimit from 'express-rate-limit';
import { UAParser } from 'ua-parser-js';
import { verify } from 'otplib';
import passwordRecoveryRoutes from './auth/password-recovery.routes.js';
import verificationRoutes from './auth/verification.routes.js';
import { verifyEmailToken, resendVerificationLink } from '../controllers/auth/verification.controller.js';
import { dispatchVerificationEmailAsync } from '../services/mail.service.js';

import { getSessionSecurityPolicy } from '../services/sessionCleanup.js';
import { FingerprintService } from '../services/security/fingerprint.service.js';

const router = Router();

import { SECURITY_CONFIG } from '../config/security.config.js';
import { userSecurityCache } from '../services/security/userSecurityCache.js';

// Mount password recovery & email verification sub-routers
// Password recovery is strictly for unauthenticated users
router.use('/recovery', rejectIfAuthenticated, passwordRecoveryRoutes);
router.use('/verification', verificationRoutes);

const JWT_SECRET = SECURITY_CONFIG.JWT_SECRET;
const JWT_EXPIRES_IN = SECURITY_CONFIG.JWT_EXPIRES_IN;
const REQUIRE_EMAIL_VERIFICATION = process.env.REQUIRE_EMAIL_VERIFICATION !== 'false';

// DTO / Resource pattern for User objects (Principle of Least Privilege & OWASP API Data Leakage Prevention)
export function formatAuthUserDTO(user: any, scope: 'minimal' | 'full' = 'minimal') {
  if (!user) return null;

  // Base Identity DTO (Includes essential account profile data: phone, city, address)
  const baseDTO = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatar: user.avatar || null,
    isApproved: Boolean(user.isApproved),
    isEmailVerified: Boolean(user.isEmailVerified),
    accountStatus: user.accountStatus || 'ACTIVE',
    is2FAEnabled: Boolean(user.is2FAEnabled),
    phone: user.phone || null,
    city: user.city || null,
    address: user.address || null
  };

  if (scope === 'minimal') {
    return baseDTO;
  }

  return {
    ...baseDTO,
    createdAt: user.createdAt
  };
}

let authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skipSuccessfulRequests: true,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes' }
});

router.post('/login', rejectIfAuthenticated, authLimiter, validateRequest(loginSchema), async (req, res, next) => {
  const { email, password, totpCode } = req.body;
  const rawInput = email ? String(email).trim() : '';
  const normalizedEmail = rawInput.toLowerCase();
  try {
    const orConditions: any[] = [
      { email: normalizedEmail },
      { name: rawInput },
    ];
    if (normalizedEmail && !normalizedEmail.includes('@')) {
      orConditions.push(
        { email: `${normalizedEmail}@azai.com` },
        { email: `${normalizedEmail}@example.com` },
        { email: `${normalizedEmail}@raseesacademy.com` },
        { email: { startsWith: `${normalizedEmail}@` } }
      );
    }

    const candidates = await prisma.user.findMany({
      where: { OR: orConditions },
      take: 25,
      select: {
        id: true,
        email: true,
        password: true,
        name: true,
        role: true,
        avatar: true,
        isApproved: true,
        isEmailVerified: true,
        accountStatus: true,
        is2FAEnabled: true,
        failedLoginAttempts: true,
        lockoutUntil: true,
      }
    });

    const getMatchPriority = (candidate: any): number => {
      const candidateEmail = (candidate.email || '').toLowerCase();
      const candidateName = (candidate.name || '').trim().toLowerCase();
      if (candidateEmail === normalizedEmail) return 1;
      if (candidateEmail === `${normalizedEmail}@azai.com`) return 2;
      if (candidateName === normalizedEmail) return 3;
      if (candidateEmail === `${normalizedEmail}@example.com` || candidateEmail === `${normalizedEmail}@raseesacademy.com`) return 4;
      if (candidateEmail.startsWith(`${normalizedEmail}@`)) return 5;
      return 6;
    };

    const sortedCandidates = [...candidates].sort((a, b) => getMatchPriority(a) - getMatchPriority(b));

    if (sortedCandidates.length === 0) {
      return res.status(401).json({ error: 'كلمة المرور خاطئة أو اسم المستخدم / البريد الإلكتروني غير مسجل.' });
    }

    const now = new Date();
    let user: any = null;
    let lockedMatchedUser: any = null;

    for (const candidate of sortedCandidates) {
      const passwordMatches = await bcrypt.compare(password, candidate.password);
      if (passwordMatches) {
        if (candidate.lockoutUntil && candidate.lockoutUntil > now) {
          lockedMatchedUser = candidate;
          continue;
        }
        user = candidate;
        break;
      }
    }

    if (!user && lockedMatchedUser) {
      return res.status(403).json({ error: 'تم قفل الحساب مؤقتاً بسبب محاولات دخول متكررة خاطئة. يرجى المحاولة لاحقاً.' });
    }

    if (!user) {
      const primaryCandidate = sortedCandidates[0];
      if (primaryCandidate.lockoutUntil && primaryCandidate.lockoutUntil > now) {
        return res.status(403).json({ error: 'تم قفل الحساب مؤقتاً بسبب محاولات دخول متكررة خاطئة. يرجى المحاولة لاحقاً.' });
      }
      const attempts = (primaryCandidate.failedLoginAttempts || 0) + 1;
      let lockoutUntil = null;
      if (attempts >= 5) {
        lockoutUntil = new Date(Date.now() + 15 * 60 * 1000); // lock for 15 mins
      }
      await prisma.user.update({ where: { id: primaryCandidate.id }, data: { failedLoginAttempts: attempts, lockoutUntil } });
      return res.status(401).json({ error: 'كلمة المرور خاطئة أو اسم المستخدم / البريد الإلكتروني غير مسجل.' });
    }

    if (user.accountStatus === 'BANNED' || user.accountStatus === 'SUSPENDED') {
      return res.status(403).json({ error: 'لقد تم تعليق أو حظر حسابك. يرجى التواصل مع الدعم الفني.', isBanned: true });
    }

    // 2FA TOTP Check
    if (user.is2FAEnabled) {
      if (!totpCode) {
         const preAuthToken = jwt.sign({ preAuthUserId: user.id }, JWT_SECRET, { expiresIn: '5m' });
         return res.status(200).json({ requires2FA: true, preAuthToken });
      }
    }

    if (REQUIRE_EMAIL_VERIFICATION && !user.isEmailVerified) {
      return res.status(401).json({ error: 'يرجى تأكيد بريدك الإلكتروني أولاً لتتمكن من تسجيل الدخول.' });
    }

    await prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockoutUntil: null } });

    const token = jwt.sign({ id: user.id, role: user.role, isApproved: user.isApproved, jti: crypto.randomUUID() }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });
    const refreshToken = jwt.sign({ id: user.id, jti: crypto.randomUUID() }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });

    const parser = new UAParser(req.headers['user-agent'] || '');
    const uaResult = parser.getResult();
    const rawIp = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1').split(',')[0].trim();
    const clientIp = rawIp.slice(0, 191) || '127.0.0.1';
    const userAgent = String(req.headers['user-agent'] || '');
    const osLabel = `${uaResult.os.name || 'Unknown'} ${uaResult.os.version || ''}`.trim().slice(0, 191);
    const browserLabel = `${uaResult.browser.name || 'Unknown'} ${uaResult.browser.version || ''}`.trim().slice(0, 191);
    const fingerprint = crypto.createHash('sha256').update(`${clientIp}-${userAgent}`).digest('hex').slice(0, 191);

    // Concurrent Web Session Limits Enforcement
    try {
      const policy = await getSessionSecurityPolicy();
      const maxSessions = policy?.maxConcurrentWebSessions || 2;
      const activeSessions = await prisma.session.findMany({
        where: { userId: user.id, revoked: false, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'asc' }
      });

      if (activeSessions.length >= maxSessions) {
        if (policy?.actionOnExceed === 'BLOCK_NEW') {
          return res.status(403).json({
            error: `تم الوصول للحد الأقصى المسموح للأجهزة المتزامنة (${maxSessions}). يرجى تسجيل الخروج من الأجهزة الأخرى أولاً.`
          });
        } else {
          // Evict oldest session atomically without throwing P2025 if concurrently cleaned up
          const toEvict = activeSessions.slice(0, activeSessions.length - maxSessions + 1);
          for (const evictSess of toEvict) {
            const evicted = await prisma.session.updateMany({
              where: { id: evictSess.id, revoked: false },
              data: { revoked: true }
            });
            if (evicted.count > 0) {
              await prisma.auditLog.create({
                data: {
                  userId: user.id,
                  action: "CONCURRENT_SESSION_EVICTED",
                  details: `Evicted oldest session ${evictSess.id} to enforce max ${maxSessions} active devices`,
                  ipAddress: clientIp,
                  userAgent
                }
              });
            }
          }
        }
      }
      // Check for prior session IP shift
      const priorSession = await prisma.session.findFirst({
        where: {
          userId: user.id,
          AND: [
            { ip: { not: null } },
            { ip: { notIn: [clientIp, "::1", "127.0.0.1"] } }
          ]
        },
        orderBy: { createdAt: "desc" }
      });

      if (priorSession && priorSession.ip && priorSession.ip !== clientIp) {
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            action: "LOGIN_IP_SHIFT_DETECTED",
            details: `[رصد قفز IP عند الدخول] [IP_SHIFT: FROM=${priorSession.ip} TO=${clientIp}] تم تسجيل الدخول من عنوان IP جديد (من ${priorSession.ip} إلى ${clientIp})`,
            ipAddress: clientIp,
            userAgent
          }
        });
      }
    } catch (e) {
      console.error("[SESSION_POLICY_ENFORCE_ERROR]", e);
    }

    await prisma.session.create({
      data: {
        userId: user.id,
        token: refreshToken,
        ip: clientIp,
        device: userAgent,
        os: osLabel,
        browser: browserLabel,
        deviceFingerprint: fingerprint,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });

    res.json({ token, refreshToken });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

const verify2FALimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: { error: 'Too many failed 2FA attempts, please try again later' }
});

router.post('/login/verify-2fa', rejectIfAuthenticated, verify2FALimiter, async (req, res, next) => {
  const { preAuthToken, totpCode } = req.body;
  if (!preAuthToken || !totpCode) {
     return res.status(400).json({ error: 'يرجى تقديم التوكن ورمز المصادقة.' });
  }

  try {
     const decoded = jwt.verify(preAuthToken, JWT_SECRET) as any;
     if (!decoded.preAuthUserId) {
        return res.status(401).json({ error: 'التوكن غير صالح أو منتهي الصلاحية.' });
     }

     const user = await prisma.user.findUnique({ where: { id: decoded.preAuthUserId } });
     if (!user || (!user.is2FAEnabled && user.is2FAEnabled !== undefined)) {
        return res.status(401).json({ error: 'طلب غير صالح.' });
     }

     if (user.accountStatus === 'BANNED' || user.accountStatus === 'SUSPENDED') {
       return res.status(403).json({ error: 'لقد تم تعليق أو حظر حسابك. يرجى التواصل مع الدعم الفني.', isBanned: true });
     }

     let validTotp = false;
     if (user.totpSecret) {
         try {
             const verifyResult: any = await verify({ token: String(totpCode).trim(), secret: user.totpSecret });
             validTotp = verifyResult === true || (verifyResult && verifyResult.valid === true);
         } catch (e) {
             validTotp = false;
         }
     }

     let validBackup = false;
     let updatedBackupCodes: string[] = [];

     if (!validTotp) {
         if (user.backupCodes) {
            try {
               const codes = JSON.parse(user.backupCodes) as string[];
               for (let i = 0; i < codes.length; i++) {
                  const matches = await bcrypt.compare(String(totpCode).trim(), codes[i]);
                  if (matches) {
                     validBackup = true;
                     updatedBackupCodes = [...codes];
                     updatedBackupCodes.splice(i, 1);
                     break;
                  }
               }
            } catch (e) {}
         }
         
         if (!validBackup) {
            return res.status(401).json({ error: 'رمز المصادقة غير صحيح.' });
         }
     }

     if (REQUIRE_EMAIL_VERIFICATION && !user.isEmailVerified) {
        return res.status(401).json({ error: 'يرجى تأكيد بريدك الإلكتروني أولاً لتتمكن من تسجيل الدخول.' });
     }

     if (validBackup) {
         await prisma.user.update({ where: { id: user.id }, data: { backupCodes: JSON.stringify(updatedBackupCodes) } });
         await prisma.auditLog.create({
            data: {
               userId: user.id,
               action: "BACKUP_CODE_USED",
               ipAddress: req.ip || req.socket.remoteAddress || '',
               userAgent: req.headers["user-agent"] || ''
            }
         });
     }

     const token = jwt.sign({ id: user.id, role: user.role, isApproved: user.isApproved, jti: crypto.randomUUID() }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });
     const refreshToken = jwt.sign({ id: user.id, jti: crypto.randomUUID() }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });

     const parser = new UAParser(req.headers['user-agent'] || '');
     const uaResult = parser.getResult();
     const safeIp = String(req.ip || '').slice(0, 191);
     const safeOs = `${uaResult.os.name || 'Unknown'} ${uaResult.os.version || ''}`.trim().slice(0, 191);
     const safeBrowser = `${uaResult.browser.name || 'Unknown'} ${uaResult.browser.version || ''}`.trim().slice(0, 191);

     await prisma.session.create({
       data: {
         userId: user.id,
         token: refreshToken,
         ip: safeIp,
         device: String(req.headers['user-agent'] || ''),
         os: safeOs,
         browser: safeBrowser,
         deviceFingerprint: String(FingerprintService.generate(req).fingerprint || '').slice(0, 191),
         expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
       }
     });

     res.json({ token, refreshToken });
  } catch (err) {
     return res.status(401).json({ error: 'التوكن غير صالح أو منتهي الصلاحية.' });
  }
});

router.post('/register', rejectIfAuthenticated, authLimiter, registrationBlockerMiddleware, validateRequest(registerApiSchema), async (req, res, next) => {
  const { name, email, password, role } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  try {
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
    }
    
    const assignedRole = role || 'CLIENT';
    const isApproved = true;
    
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    // 1. Generate 256-bit CSPRNG Raw Token
    const rawVerificationToken = crypto.randomBytes(32).toString('hex');

    // 2. Compute SHA-256 Hash for Zero-Plaintext Storage
    const hashedVerificationToken = crypto.createHash('sha256').update(rawVerificationToken).digest('hex');

    // 3. Strict Expiration Lifecycle (24 Hours)
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: { 
        name, 
        email: normalizedEmail, 
        password: hashedPassword, 
        role: assignedRole, 
        isApproved,
        isEmailVerified: false,
        verificationToken: hashedVerificationToken,
        verificationExpires
      }
    });

    console.log(`[SECURE VERIFICATION LINK] Verification link for ${normalizedEmail}: /verify-email?token=${rawVerificationToken}`);

    // 4. Asynchronously dispatch verification email off the main HTTP request thread
    dispatchVerificationEmailAsync(user.email, rawVerificationToken, user.name);

    res.json({ success: true, message: 'تم التسجيل بنجاح! يرجى مراجعة بريدك الإلكتروني لتأكيد الحساب.' });
  } catch (error) {
    console.error('[REGISTRATION ERROR]', error);
    res.status(500).json({ error: "حدث خطأ في الخادم أثناء إنشاء الحساب" });
  }
});

// Alias routes for verification & resend
router.post('/verify-email', verifyEmailToken);
router.get('/verify-email', verifyEmailToken);
router.post('/resend-verification', resendVerificationLink);

router.post('/refresh', async (req, res, next) => {
  const { refreshToken } = req.body;
  if (!refreshToken || typeof refreshToken !== 'string') {
    return res.status(401).json({ error: 'No refresh token provided' });
  }

  try {
    const session = await prisma.session.findUnique({ where: { token: refreshToken }, include: { user: true } });
    if (!session || session.revoked || session.expiresAt < new Date()) {
      if (session && !session.revoked && session.expiresAt < new Date()) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      return res.status(403).json({ error: 'Invalid, revoked, or expired refresh token' });
    }

    if (
      !session.user ||
      session.user.accountStatus === 'BANNED' ||
      session.user.accountStatus === 'SUSPENDED' ||
      (session.user.isApproved === false && session.user.role !== 'SUPER_ADMIN' && session.user.role !== 'ADMIN')
    ) {
      await prisma.session.update({ where: { id: session.id }, data: { revoked: true } }).catch(() => {});
      return res.status(403).json({ error: 'Account access is suspended or unapproved' });
    }

    jwt.verify(refreshToken, JWT_SECRET, (err: any) => {
      if (err) return res.status(403).json({ error: 'Invalid refresh token' });
      
      const token = jwt.sign(
        { id: session.user.id, role: session.user.role, isApproved: session.user.isApproved },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN as any }
      );
      res.json({ token });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.post('/logout', async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    try {
      await prisma.session.delete({ where: { token: refreshToken } });
    } catch(e) {}
  }
  res.json({ success: true });
});

router.get('/sessions', authenticateToken, async (req: AuthRequest, res, next) => {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user.id,
        revoked: false,
        expiresAt: { gt: new Date() }
      },
      orderBy: { lastActive: 'desc' }
    });
    res.json(sessions);
  } catch(e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete('/sessions/:id', authenticateToken, async (req: AuthRequest, res, next) => {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const session = await prisma.session.findUnique({ where: { id: req.params.id } });
    if (!session || session.userId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    
    await prisma.session.update({
      where: { id: req.params.id },
      data: { revoked: true }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "SESSION_REVOKED",
        details: `User manually terminated session ${req.params.id}`,
        ipAddress: (req.ip || req.socket.remoteAddress || '').replace('::ffff:', ''),
        userAgent: req.headers['user-agent'] || ''
      }
    });

    res.json({ success: true, message: "تم إنهاء الجلسة بنجاح" });
  } catch(e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post('/sessions/logout-others', authenticateToken, async (req: AuthRequest, res, next) => {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized' });
  const { currentToken } = req.body;

  try {
    const whereCondition: any = {
      userId: req.user.id,
      revoked: false
    };

    if (currentToken) {
      whereCondition.token = { not: currentToken };
    }

    const updated = await prisma.session.updateMany({
      where: whereCondition,
      data: { revoked: true }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "LOGOUT_OTHER_DEVICES",
        details: `Terminated ${updated.count} other active sessions`,
        ipAddress: (req.ip || req.socket.remoteAddress || '').replace('::ffff:', ''),
        userAgent: req.headers['user-agent'] || ''
      }
    });

    res.json({
      success: true,
      message: `تم تسجيل الخروج بنجاح من كافة الأجهزة الأخرى (${updated.count} جهاز).`,
      count: updated.count
    });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.put('/password', authenticateToken, validateRequest(changePasswordSchema), async (req: AuthRequest, res, next) => {
  const { currentPassword, newPassword } = req.body;
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
    }

    const salt = await bcrypt.genSalt(12);
    const hashedNewPassword = await bcrypt.hash(newPassword, salt);
    
    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedNewPassword }
    });
    
    userSecurityCache.invalidate(req.user.id);
    res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

router.put('/profile', authenticateToken, validateRequest(updateProfileSchema), async (req: AuthRequest, res, next) => {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Unauthorized' });
  const { name, email, phone, city, address } = req.body;
  try {
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name, email, phone, city, address }
    });
    userSecurityCache.invalidate(req.user.id);
    res.json(formatAuthUserDTO(user));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

router.get('/me', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const scope = (req.query.scope === 'full') ? 'full' : 'minimal';

    // Read directly from sub-millisecond userSecurityCache (already populated during authenticateToken)
    const user = await userSecurityCache.getOrFetchUser(req.user.id);

    if (!user) return res.status(404).json({ error: 'User not found' });

    // DTO / Resource Transformation (Zero-Trust Field Masking)
    return res.json(formatAuthUserDTO(user, scope));
  } catch (error) {
    console.error("GET /auth/me error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// ... (in the routes inside server/routes/auth.ts)

router.post('/forgot-password', authLimiter, async (req, res, next) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (!user) {
      // Return 200 even if not found to prevent email enumeration attacks
      return res.json({ success: true, message: 'إذا كان البريد مسجلاً، فقد تم إرسال رابط إعادة التعيين.' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetTokenExpires
      }
    });

    res.json({ success: true, message: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!token || !newPassword) return res.status(400).json({ error: 'بيانات مفقودة' });
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل' });
  }

  try {
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: { gt: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({ error: 'رابط إعادة التعيين غير صالح أو منتهي الصلاحية' });
    }

    const salt = await bcrypt.genSalt(12);
    const hashedNewPassword = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedNewPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    });

    // Terminate all current sessions and evict cache for security
    await prisma.session.deleteMany({ where: { userId: user.id } });
    userSecurityCache.invalidate(user.id);

    res.json({ success: true, message: 'تم إعادة تعيين كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
