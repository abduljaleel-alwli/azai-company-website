
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import validator from 'validator';
import prisma from '../../models/prisma.js';
import { formatAuthUserDTO } from '../../routes/auth.js';
import { dispatchVerificationEmailAsync } from '../../services/mail.service.js';
import { StorageSafetyService } from '../../services/storage/storageSafety.service.js';
import { userSecurityCache } from '../../services/security/userSecurityCache.js';

const AVATARS_DIR = path.join(process.cwd(), "uploads", "avatars");

const deleteOldAvatarFile = async (avatarUrl?: string | null) => {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
  try {
    const filename = path.basename(avatarUrl);
    if (filename && filename !== '.' && filename !== '..') {
      const isManaged = await StorageSafetyService.isManagedMediaAsset(filename);
      if (isManaged) return; // Do not delete if also a central platform asset

      const filePath = path.join(AVATARS_DIR, filename);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
    }
  } catch (err) {
    console.error('Failed to delete old avatar file:', err);
  }
};

export const updateProfile = async (req: any, res: Response) => {
  const { name, email, phone, city, address } = req.body;
  try {
    const currentUser = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!currentUser) return res.status(404).json({ error: 'المستخدم غير موجود' });

    const updateData: any = { name, phone, city, address };
    let emailChanged = false;

    if (email && email.toLowerCase() !== currentUser.email.toLowerCase()) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing && existing.id !== req.user.id) {
        return res.status(400).json({ error: 'البريد الإلكتروني الجديد مستخدم بالفعل من قبل حساب آخر.' });
      }

      updateData.email = email;
      emailChanged = true;

      if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'false') {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

        updateData.isEmailVerified = false;
        updateData.verificationToken = hashedToken;
        updateData.verificationExpires = expires;

        dispatchVerificationEmailAsync(email, rawToken, name || currentUser.name);
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: updateData
    });
    userSecurityCache.invalidate(req.user.id);

    const userDto = formatAuthUserDTO(updatedUser, 'full');
    res.json({
      ...userDto,
      message: emailChanged && process.env.REQUIRE_EMAIL_VERIFICATION !== 'false'
        ? 'تم تحديث بياناتك بنجاح. تم إرسال رابط تفعيل إلى عنوان بريدك الإلكتروني الجديد.'
        : 'تم تحديث البيانات بنجاح.'
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: "خطأ في خادم النظام" });
  }
};

export const updatePassword = async (req: any, res: Response) => {
  const { currentPassword, newPassword } = req.body;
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
    res.status(500).json({ error: "Server error" });
  }
};

export const updateAvatar = async (req: any, res: Response) => {
  const { avatar } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });

    let newAvatarUrl: string | null = null;

    if (avatar) {
      if (!validator.isDataURI(avatar) || !avatar.startsWith('data:image/')) {
        return res.status(400).json({ error: 'تنسيق الصورة غير مدعوم. يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP أو GIF.' });
      }

      // Determine extension from mime type
      const headerEndIndex = avatar.indexOf(';base64,');
      if (headerEndIndex === -1) {
        return res.status(400).json({ error: 'صيغة الصورة غير مدعومة. يرجى استخدام (JPG, PNG, WEBP, GIF).' });
      }

      const mimeType = avatar.substring('data:image/'.length, headerEndIndex).toLowerCase();
      const allowedMimes: Record<string, string> = {
        jpeg: '.jpg',
        jpg: '.jpg',
        png: '.png',
        webp: '.webp',
        gif: '.gif',
      };

      const ext = allowedMimes[mimeType];
      if (!ext) {
        return res.status(400).json({ error: 'صيغة الصورة غير مدعومة. يرجى استخدام (JPG, PNG, WEBP, GIF).' });
      }

      const base64Data = avatar.substring(headerEndIndex + ';base64,'.length);
      const buffer = Buffer.from(base64Data, 'base64');

      if (buffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'حجم ملف الصورة كبير جداً. الحد الأقصى المسموح هو 5 ميجابايت.' });
      }

      // Ensure directory exists
      if (!fs.existsSync(AVATARS_DIR)) {
        fs.mkdirSync(AVATARS_DIR, { recursive: true });
      }

      // Generate secure unique filename
      const fileName = `avatar-${user.id}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      const filePath = path.join(AVATARS_DIR, fileName);

      // Save file to disk
      fs.writeFileSync(filePath, buffer);

      // Clean up previous avatar file if exists
      deleteOldAvatarFile(user.avatar);

      newAvatarUrl = `/uploads/avatars/${fileName}`;
    } else {
      // User removed avatar: clean up file on disk
      deleteOldAvatarFile(user.avatar);
      newAvatarUrl = null;
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatar: newAvatarUrl }
    });
    userSecurityCache.invalidate(req.user.id);

    const userDto = formatAuthUserDTO(updatedUser, 'full');
    res.json({
      ...userDto,
      message: newAvatarUrl ? 'تم رفع وحفظ صورة الملف الشخصي بنجاح!' : 'تم حذف صورة الملف الشخصي.'
    });
  } catch (error) {
    console.error('Update avatar error:', error);
    res.status(500).json({ error: "حدث خطأ في خادم النظام أثناء تحديث الصورة." });
  }
};
