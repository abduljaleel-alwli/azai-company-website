import { Request, Response } from 'express';
import { paymentSettingsSchema } from '../../../validations/admin/settings/payment.js';
import prisma from "../../../models/prisma.js";
import { persistPaymentSettings } from '../../../services/admin/settings/payment.service.js';
import { verifySudoPassword } from '../../../services/admin/settings/settings.service.js';

// DTO / Resource Transformer (Principle of Least Privilege)
const formatPaymentSettingsDTO = (settings: any, requestedFields?: string[]) => {
  if (!settings) return null;

  // Mask sensitive data immediately, or remove it entirely
  const maskedPaypalSecret = settings.paypalClientSecret 
      ? `${settings.paypalClientSecret.substring(0, 5)}...` 
      : null;

  const maskedCybersourceSecret = settings.cybersourceSecretKey
      ? `${settings.cybersourceSecretKey.substring(0, 5)}...`
      : null;

  const dto: any = {
      enableCod: settings.enableCod,
      enablePaypal: settings.enablePaypal,
      enableCybersource: settings.enableCybersource,
      paypalMode: settings.paypalMode,
      paypalClientId: settings.paypalClientId,
      paypalClientSecret: maskedPaypalSecret,
      paypalWebhookId: settings.paypalWebhookId,
      hasClientSecret: !!settings.paypalClientSecret,
      cybersourceMode: settings.cybersourceMode || 'test',
      cybersourceMerchantId: settings.cybersourceMerchantId || '',
      cybersourceKeyId: settings.cybersourceKeyId || '',
      cybersourceSecretKey: maskedCybersourceSecret,
      cybersourceProfileId: settings.cybersourceProfileId || '',
      hasCybersourceSecret: !!settings.cybersourceSecretKey,
      hasCybersourceSecretKey: !!settings.cybersourceSecretKey
  };

  // If no fields specified, return a minimal safe subset to prevent Over-fetching by default
  if (!requestedFields || requestedFields.length === 0) {
    return {
      enableCod: dto.enableCod,
      enablePaypal: dto.enablePaypal,
      enableCybersource: dto.enableCybersource,
      hasClientSecret: dto.hasClientSecret,
      hasCybersourceSecret: dto.hasCybersourceSecret
    };
  }

  // Selective Eager Loading / Field Selection
  const filteredDto: any = {};
  for (const field of requestedFields) {
    if (field in dto) {
      filteredDto[field] = dto[field];
    }
  }
  return filteredDto;
};

export const getPaymentSettings = async (req: Request, res: Response) => {
  try {
    // Parse fields query parameter (e.g. ?fields=enableCod,enablePaypal)
    let requestedFields: string[] = [];
    if (req.query.fields && typeof req.query.fields === 'string') {
      requestedFields = req.query.fields.split(',').map(f => f.trim());
    }

    // Determine which fields we actually need from the DB (Selective Eager Loading)
    const dbSelect: any = {};
    const allowedSelectFields = [
      'enableCod', 'enablePaypal', 'enableCybersource', 
      'paypalMode', 'paypalClientId', 'paypalWebhookId',
      'cybersourceMode', 'cybersourceMerchantId', 'cybersourceKeyId', 'cybersourceProfileId'
    ];
    
    let hasRequestedAllowedFields = false;
    for (const field of requestedFields) {
      if (allowedSelectFields.includes(field)) {
        dbSelect[field] = true;
        hasRequestedAllowedFields = true;
      }
    }

    // Always fetch secrets if requested or default request
    const isDefaultRequest = requestedFields.length === 0;
    if (isDefaultRequest || requestedFields.includes('hasClientSecret') || requestedFields.includes('paypalClientSecret')) {
      dbSelect.paypalClientSecret = true;
      hasRequestedAllowedFields = true;
    }

    if (isDefaultRequest || requestedFields.includes('hasCybersourceSecret') || requestedFields.includes('cybersourceSecretKey')) {
      dbSelect.cybersourceSecretKey = true;
      hasRequestedAllowedFields = true;
    }

    // If no specific valid fields requested, use defaults for DB select
    if (!hasRequestedAllowedFields) {
      dbSelect.enableCod = true;
      dbSelect.enablePaypal = true;
      dbSelect.enableCybersource = true;
    }

    let settings = await prisma.paymentSettings.findUnique({
      where: { id: 'CURRENT_PAYMENT_SETTINGS' },
      select: dbSelect
    });
    
    if (!settings) {
      // Create defaults but only return what's selected
      const created = await prisma.paymentSettings.create({
        data: { id: 'CURRENT_PAYMENT_SETTINGS' }
      });
      settings = {} as any;
      for (const key of Object.keys(dbSelect)) {
        (settings as any)[key] = (created as any)[key];
      }
    }

    const safeSettings = formatPaymentSettingsDTO(settings, requestedFields);
    
    res.json(safeSettings);
  } catch (error) {
    console.error("Payment settings error:", error);
    res.status(500).json({ error: 'حدث خطأ أثناء جلب إعدادات الدفع' });
  }
};

export const updatePaymentSettings = async (req: Request, res: Response) => {
  try {
    const data = req.body;
    
    // 1. Validate Payload
    const validatedData = paymentSettingsSchema.parse(data);

    // 2. Remove secret keys if they are empty, null, undefined, whitespace, or masked versions
    // This strictly preserves existing secret credentials in the database when updating other settings.
    const finalData = { ...validatedData } as any;

    const isSecretEmptyOrMasked = (val: any) => {
      if (val === undefined || val === null) return true;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' || trimmed.includes('...') || trimmed === 'null' || trimmed === 'undefined';
      }
      return false;
    };

    if (isSecretEmptyOrMasked(finalData.paypalClientSecret)) {
      delete finalData.paypalClientSecret;
    } else {
      finalData.paypalClientSecret = String(finalData.paypalClientSecret).trim();
    }

    if (isSecretEmptyOrMasked(finalData.cybersourceSecretKey)) {
      delete finalData.cybersourceSecretKey;
    } else {
      finalData.cybersourceSecretKey = String(finalData.cybersourceSecretKey).trim();
    }

    // Clean up string fields
    if (typeof finalData.paypalClientId === 'string') finalData.paypalClientId = finalData.paypalClientId.trim();
    if (typeof finalData.paypalWebhookId === 'string') finalData.paypalWebhookId = finalData.paypalWebhookId.trim();
    if (typeof finalData.cybersourceMerchantId === 'string') finalData.cybersourceMerchantId = finalData.cybersourceMerchantId.trim();
    if (typeof finalData.cybersourceKeyId === 'string') finalData.cybersourceKeyId = finalData.cybersourceKeyId.trim();
    if (typeof finalData.cybersourceProfileId === 'string') finalData.cybersourceProfileId = finalData.cybersourceProfileId.trim();

    // 3. Persist
    await persistPaymentSettings(
        (req as any).user?.id,
        req.ip || '',
        req.headers['user-agent'] || '',
        finalData
    );

    res.json({ message: 'تم تحديث إعدادات الدفع بنجاح' });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: 'بيانات غير صالحة', details: error.errors });
    }
    res.status(400).json({ error: error.message || 'حدث خطأ' });
  }
};
