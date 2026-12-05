import bcrypt from 'bcryptjs';
import prisma from "../../../models/prisma.js";
import { updateSettingsCache } from "../../../services/settingsCache.js";
import { clearSettingsCache } from "../../../routes/store.js";
import { notifyDashboardClients } from "../../../routes/admin.js";

export const persistPaymentSettings = async (userId: string | undefined, ip: string, userAgent: string, updateData: any) => {
  const oldState = await prisma.paymentSettings.findUnique({ where: { id: "CURRENT_PAYMENT_SETTINGS" } });
  
  let s;
  if (oldState) {
    s = await prisma.paymentSettings.update({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      data: updateData
    });
  } else {
    s = await prisma.paymentSettings.create({
      data: { 
        id: "CURRENT_PAYMENT_SETTINGS",
        ...updateData 
      }
    });
  }

  clearSettingsCache();
  updateSettingsCache({
      enableCod: s.enableCod,
      enablePaypal: s.enablePaypal,
      enableCybersource: s.enableCybersource
  });

  if (updateData.enableCod !== undefined) {
    await prisma.siteSettings.update({
      where: { id: "CURRENT_SITE_SETTINGS" },
      data: { enableCod: Boolean(updateData.enableCod) }
    }).catch(() => {});
  }

  try {
    if (userId) {
      // Mask sensitive data before logging to audit trail to prevent data leakage
      const safeOldState = oldState ? { ...oldState } : null;
      if (safeOldState && safeOldState.paypalClientSecret) {
        safeOldState.paypalClientSecret = '[REDACTED]';
      }
      if (safeOldState && safeOldState.cybersourceSecretKey) {
        safeOldState.cybersourceSecretKey = '[REDACTED]';
      }
      
      const safeUpdateData = { ...updateData };
      if (safeUpdateData.paypalClientSecret) {
        safeUpdateData.paypalClientSecret = '[REDACTED]';
      }
      if (safeUpdateData.cybersourceSecretKey) {
        safeUpdateData.cybersourceSecretKey = '[REDACTED]';
      }

      await prisma.auditLog.create({
        data: {
          userId: userId,
          action: "UPDATE_PAYMENT_SETTINGS",
          details: JSON.stringify({ previous: safeOldState, new: safeUpdateData }),
          ipAddress: ip,
          userAgent: userAgent,
        }
      });
    }
    setImmediate(() => {
      try {
        notifyDashboardClients();
      } catch (e) {}
    });
  } catch (err) {
    console.error("Audit log creation error", err);
  }

  return s;
};
