import { PrismaClient } from "@prisma/client";
import { addMoney, subMoney, mulMoney, divMoney, roundMoney } from "../../shared/currency.js";

const prisma = new PrismaClient();

export interface TaxSettingsData {
  id: string;
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxType: 'PERCENTAGE' | 'FLAT' | string;
  taxInclusion: 'EXCLUSIVE' | 'INCLUSIVE' | string;
  applyToShipping: boolean;
  taxNumber: string | null;
  updatedAt?: Date;
}

export interface TaxCalculationParams {
  subtotal: number;
  shippingFee?: number;
  discountAmount?: number;
  customTaxSettings?: TaxSettingsData | null;
}

export interface TaxCalculationResult {
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  shippingFee: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
  taxSettingsSnapshot: {
    taxEnabled: boolean;
    taxName: string;
    taxRate: number;
    taxType: string;
    taxInclusion: string;
    taxNumber: string | null;
  };
}

let cachedTaxSettings: TaxSettingsData | null = null;
let lastCacheFetchTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache

export async function getTaxSettings(forceRefresh = false): Promise<TaxSettingsData> {
  const now = Date.now();
  if (!forceRefresh && cachedTaxSettings && (now - lastCacheFetchTime < CACHE_TTL_MS)) {
    return cachedTaxSettings;
  }
  let settings = await prisma.taxSettings.findUnique({
    where: { id: "CURRENT_TAX_SETTINGS" }
  });

  if (!settings) {
    settings = await prisma.taxSettings.create({
      data: {
        id: "CURRENT_TAX_SETTINGS",
        taxEnabled: true,
        taxName: "ضريبة القيمة المضافة (VAT)",
        taxRate: 15.0,
        taxType: "PERCENTAGE",
        taxInclusion: "EXCLUSIVE",
        applyToShipping: false,
        taxNumber: "310123456700003"
      }
    });
  }

  cachedTaxSettings = settings;
  lastCacheFetchTime = now;
  return settings;
}

export function invalidateTaxSettingsCache(): void {
  cachedTaxSettings = null;
  lastCacheFetchTime = 0;
}

export async function calculateTaxAndTotals(params: TaxCalculationParams): Promise<TaxCalculationResult> {
  const subtotal = Math.max(0, roundMoney(params.subtotal || 0));
  const shippingFee = Math.max(0, roundMoney(params.shippingFee || 0));
  const discountAmount = Math.max(0, roundMoney(params.discountAmount || 0));
  const discountedSubtotal = Math.max(0, subMoney(subtotal, discountAmount));

  const taxSettings = params.customTaxSettings || (await getTaxSettings());
  const taxSnapshot = {
    taxEnabled: !!taxSettings.taxEnabled,
    taxName: taxSettings.taxName || "ضريبة القيمة المضافة (VAT)",
    taxRate: Number(taxSettings.taxRate) || 0,
    taxType: taxSettings.taxType || "PERCENTAGE",
    taxInclusion: taxSettings.taxInclusion || "EXCLUSIVE",
    taxNumber: taxSettings.taxNumber || null
  };

  if (!taxSettings.taxEnabled || taxSnapshot.taxRate <= 0) {
    return {
      subtotal,
      discountAmount,
      discountedSubtotal,
      shippingFee,
      taxableAmount: 0,
      taxAmount: 0,
      grandTotal: addMoney(discountedSubtotal, shippingFee),
      taxSettingsSnapshot: taxSnapshot
    };
  }

  const taxableAmount = addMoney(
    discountedSubtotal,
    taxSettings.applyToShipping ? shippingFee : 0
  );

  let rawTax = 0;
  let grandTotal = 0;

  if (taxSnapshot.taxInclusion === "INCLUSIVE") {
    // Inclusive tax: prices already contain tax
    if (taxSnapshot.taxType === "PERCENTAGE") {
      const taxRateDec = divMoney(taxSnapshot.taxRate, 100);
      const preTaxAmount = divMoney(taxableAmount, addMoney(1, taxRateDec));
      rawTax = subMoney(taxableAmount, preTaxAmount);
    } else {
      rawTax = Math.min(taxableAmount, taxSnapshot.taxRate);
    }
    const taxAmount = roundMoney(rawTax);
    grandTotal = addMoney(discountedSubtotal, shippingFee);

    return {
      subtotal,
      discountAmount,
      discountedSubtotal,
      shippingFee,
      taxableAmount,
      taxAmount,
      grandTotal,
      taxSettingsSnapshot: taxSnapshot
    };
  } else {
    // Exclusive tax: tax added on top
    if (taxSnapshot.taxType === "PERCENTAGE") {
      const taxRateDec = divMoney(taxSnapshot.taxRate, 100);
      rawTax = mulMoney(taxableAmount, taxRateDec);
    } else {
      rawTax = taxSnapshot.taxRate;
    }
    const taxAmount = roundMoney(rawTax);
    grandTotal = addMoney(addMoney(discountedSubtotal, shippingFee), taxAmount);

    return {
      subtotal,
      discountAmount,
      discountedSubtotal,
      shippingFee,
      taxableAmount,
      taxAmount,
      grandTotal,
      taxSettingsSnapshot: taxSnapshot
    };
  }
}
