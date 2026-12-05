import bcrypt from 'bcryptjs';
import prisma from "../../../models/prisma.js";
import { clearSettingsCache } from "../../../routes/store.js";
import { updateSettingsCache } from "../../../services/settingsCache.js";
import { notifyDashboardClients } from "../../../routes/admin.js";
import { clearSeoCache } from "../../seo.service.js";
import { clearSsrCache } from "../../ssr.service.js";

export const verifySudoPassword = async (userId: string | undefined, sudoPassword: string) => {
  if (!sudoPassword) {
    throw new Error("كلمة المرور مطلوبة لتأكيد هذه التعديلات الحساسة");
  }
  if (!userId) {
    throw new Error("غير مصرح لك");
  }
  const adminUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!adminUser) throw new Error("غير مصرح لك");
  
  const isPasswordValid = await bcrypt.compare(sudoPassword, adminUser.password);
  if (!isPasswordValid) {
    throw new Error("كلمة المرور غير صحيحة");
  }
};

export const persistSettings = async (userId: string | undefined, ip: string, userAgent: string, updateData: any, actionName: string) => {
  const oldState = await prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } });
  
  let s;
  if (oldState) {
    s = await prisma.siteSettings.update({
      where: { id: "CURRENT_SITE_SETTINGS" },
      data: updateData
    });
  } else {
    s = await prisma.siteSettings.create({
      data: { 
        id: "CURRENT_SITE_SETTINGS", 
        socialLinks: "[]",
        ...updateData 
      }
    });
  }

  clearSettingsCache();
  clearSeoCache();
  clearSsrCache();
  updateSettingsCache({
      maintenanceMode: s.maintenanceMode,
      allowNewRegistrations: s.allowNewRegistrations,
      pauseOrders: s.pauseOrders,
      maintenanceMessage: s.maintenanceMessage,
      globalShippingFee: s.globalShippingFee,
      freeShippingThreshold: s.freeShippingThreshold,
      isFreeShippingThresholdEnabled: s.isFreeShippingThresholdEnabled,
      siteName: s.siteName
  });

  try {
    if (userId) {
      await prisma.auditLog.create({
        data: {
          userId: userId,
          action: actionName,
          details: JSON.stringify({ previous: oldState, new: updateData }),
          ipAddress: ip,
          userAgent: userAgent,
        }
      });
    }
    // We notify clients asynchronously, it's fine if it's slightly delayed or throttled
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
