import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import bcrypt from 'bcryptjs';
import prisma from '../../../models/prisma.js';
import { generateSudoToken } from '../../../middlewares/sudo.js';

export const verifySudoSession = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { password, payloadString } = req.body;
    
    if (!password) {
      return res.status(400).json({ error: "كلمة المرور مطلوبة" });
    }
    
    if (typeof payloadString !== 'string') {
       return res.status(400).json({ error: "Payload string is required" });
    }

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "غير مصرح لك" });
    }

    const adminUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!adminUser) {
       return res.status(401).json({ error: "غير مصرح لك" });
    }

    const isPasswordValid = await bcrypt.compare(password, adminUser.password);
    if (!isPasswordValid) {
      // Log the failed attempt
      await prisma.auditLog.create({
        data: {
          userId: userId,
          action: "Failed Sudo Authentication",
          details: "Attempted to verify sudo mode with an incorrect password.",
          ipAddress: req.ip || req.socket.remoteAddress || "Unknown",
          userAgent: req.headers["user-agent"] || "Unknown"
        }
      });
      return res.status(403).json({ error: "كلمة المرور غير صحيحة" });
    }

    const token = generateSudoToken(userId, payloadString);

    res.json({ sudoToken: token });
  } catch (error) {
    next(error);
  }
};
