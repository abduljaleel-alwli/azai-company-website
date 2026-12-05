import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import prisma from '../../../models/prisma.js';
import { getTaxSettings, invalidateTaxSettingsCache } from '../../../services/tax.service.js';

export const getAdminTaxSettings = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const settings = await getTaxSettings();
    res.json(settings);
  } catch (error) {
    next(error);
  }
};

export const updateAdminTaxSettings = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { taxEnabled, taxName, taxRate, taxType, taxInclusion, applyToShipping, taxNumber } = req.body;

    const oldState = await prisma.taxSettings.findUnique({
      where: { id: "CURRENT_TAX_SETTINGS" }
    });

    const updateData = {
      taxEnabled: Boolean(taxEnabled),
      taxName: taxName ? String(taxName).trim() : "ضريبة القيمة المضافة (VAT)",
      taxRate: Math.max(0, Number(taxRate) || 0),
      taxType: taxType === 'FLAT' ? 'FLAT' : 'PERCENTAGE',
      taxInclusion: taxInclusion === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
      applyToShipping: Boolean(applyToShipping),
      taxNumber: taxNumber ? String(taxNumber).trim() : null
    };

    const updated = await prisma.taxSettings.upsert({
      where: { id: "CURRENT_TAX_SETTINGS" },
      update: updateData,
      create: {
        id: "CURRENT_TAX_SETTINGS",
        ...updateData
      }
    });

    invalidateTaxSettingsCache();

    // Audit Logging
    const ip = req.ip || req.socket?.remoteAddress || 'UNKNOWN';
    const userAgent = req.headers['user-agent'] || 'UNKNOWN';

    if (req.user?.id) {
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: "UPDATE_TAX_SETTINGS",
          details: JSON.stringify({ previous: oldState, updated: updateData }),
          ipAddress: String(ip),
          userAgent: String(userAgent)
        }
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
};
