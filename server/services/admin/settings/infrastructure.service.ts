import prisma from "../../../models/prisma.js";
import { notifyDashboardClients } from "../../../routes/admin.js";
import { clearSettingsCache } from "../../../routes/store.js";

export const getInfrastructureSettings = async (requestedFields: string[] = []) => {
  const allowedSelectFields = [
    'smtpHost', 'smtpPort', 'smtpUser', 'emailFrom',
    'storageProvider', 's3Bucket', 's3Region', 's3AccessKey', 'webhookUrl'
  ];

  let dbSelect: any = {};
  let hasRequestedAllowedFields = false;

  for (const field of requestedFields) {
    if (allowedSelectFields.includes(field)) {
      dbSelect[field] = true;
      hasRequestedAllowedFields = true;
    }
  }

  // Fallback to sensible defaults if no valid fields specified
  if (!hasRequestedAllowedFields) {
    dbSelect = {
      smtpHost: true,
      smtpPort: true,
      smtpUser: true,
      emailFrom: true,
      storageProvider: true,
      s3Bucket: true,
      s3Region: true,
      s3AccessKey: true,
      webhookUrl: true,
    };
  }

  let settings = await prisma.infrastructureSettings.findUnique({ 
    where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
    select: dbSelect
  });
  
  if (!settings) {
    const created = await prisma.infrastructureSettings.create({
      data: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" }
    });
    settings = {} as any;
    for (const key of Object.keys(dbSelect)) {
      (settings as any)[key] = (created as any)[key];
    }
  }

  // DTO mapping (already filtered by select, but guarantees shape)
  const dto: any = {};
  for (const key of Object.keys(dbSelect)) {
    if ((settings as any)[key] !== undefined) {
      dto[key] = (settings as any)[key];
    }
  }

  // We explicitly do NOT return encrypted passwords/secrets to the frontend.
  return dto;
};

export const persistInfrastructureSettings = async (userId: string | undefined, ip: string, userAgent: string, updateData: any) => {
  // Prisma field encryption handles the encryption at rest transparently
  if (!updateData.smtpPass) delete updateData.smtpPass;
  if (!updateData.s3SecretKey) delete updateData.s3SecretKey;
  if (!updateData.webhookSecret) delete updateData.webhookSecret;

  const s = await prisma.infrastructureSettings.upsert({
    where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
    update: updateData,
    create: { id: "CURRENT_INFRASTRUCTURE_SETTINGS", ...updateData }
  });

  clearSettingsCache();

  try {
    if (userId) {
      const safeUpdateData = { ...updateData };
      if (safeUpdateData.smtpPass) safeUpdateData.smtpPass = '[REDACTED]';
      if (safeUpdateData.s3SecretKey) safeUpdateData.s3SecretKey = '[REDACTED]';
      if (safeUpdateData.webhookSecret) safeUpdateData.webhookSecret = '[REDACTED]';

      await prisma.auditLog.create({
        data: {
          userId: userId,
          action: 'UPDATE_INFRASTRUCTURE',
          details: JSON.stringify({ note: "Infrastructure updated securely", changes: safeUpdateData }),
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
  
  // Empty array implies default fields
  return await getInfrastructureSettings([]);
};
