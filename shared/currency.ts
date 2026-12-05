/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Enterprise Centralized Currency & Localization (i18n) Architecture
 * Strictly enforces Israeli Shekel (ILS / ₪ / ش.ج) across all frontend UI,
 * backend API validation, database serialization, and payment gateways.
 */

export interface CurrencyConfiguration {
  code: string;
  symbol: string;
  symbolArabic: string;
  nameArabic: string;
  nameEnglish: string;
  decimals: number;
}

export const CURRENCY_CONFIG: CurrencyConfiguration = {
  code: 'ILS',
  symbol: '₪',
  symbolArabic: 'شيكل',
  nameArabic: 'شيكل',
  nameEnglish: 'Palestinian Shekel',
  decimals: 2,
};

export interface FormatCurrencyOptions {
  locale?: string;
  showSymbol?: boolean;
  useArabicSymbol?: boolean;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  withSpace?: boolean;
}

/**
 * Rounds monetary amounts to 2 decimal places with precision, preventing floating-point drift.
 */
export function roundMoney(amount: number | string | null | undefined): number {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
  if (isNaN(num) || !isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Enterprise Financial Precision Math Helpers
 */
export function addMoney(a: number, b: number): number {
  const aCents = Math.round(roundMoney(a) * 100);
  const bCents = Math.round(roundMoney(b) * 100);
  return (aCents + bCents) / 100;
}

export function subMoney(a: number, b: number): number {
  const aCents = Math.round(roundMoney(a) * 100);
  const bCents = Math.round(roundMoney(b) * 100);
  return (aCents - bCents) / 100;
}

export function mulMoney(a: number, multiplier: number): number {
  return roundMoney(roundMoney(a) * multiplier);
}

export function divMoney(a: number, divisor: number): number {
  if (divisor === 0) return 0;
  return roundMoney(roundMoney(a) / divisor);
}

/**
 * Localized Currency Formatter
 * Supports both Arabic display (e.g. "150.00 ش.ج") and symbol display (e.g. "₪150.00" or "150 ₪")
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  options: FormatCurrencyOptions = {}
): string {
  const val = roundMoney(amount);
  const isInt = Number.isInteger(val);
  const {
    locale = 'ar-PS',
    showSymbol = true,
    useArabicSymbol = true,
    minimumFractionDigits = isInt ? 0 : 2,
    maximumFractionDigits = isInt ? 0 : 2,
    withSpace = true,
  } = options;

  let numberString = '';
  if (isInt || (minimumFractionDigits === 0 && maximumFractionDigits === 0)) {
    numberString = Math.round(val).toString();
  } else {
    numberString = val.toLocaleString(locale, {
      minimumFractionDigits,
      maximumFractionDigits,
      numberingSystem: 'latn',
      useGrouping: false,
    });
  }

  if (!showSymbol) {
    return numberString;
  }

  const symbol = useArabicSymbol ? CURRENCY_CONFIG.symbolArabic : CURRENCY_CONFIG.symbol;
  const spacer = withSpace ? ' ' : '';

  // In Arabic RTL context, format as "1900 شيكل" or "1900 ₪"
  if (useArabicSymbol || locale.startsWith('ar')) {
    return `${numberString}${spacer}${symbol}`;
  }

  return `${symbol}${spacer}${numberString}`;
}

/**
 * Convenient alias for displaying prices on product cards and checkout
 */
export function formatPrice(
  amount: number | string | null | undefined,
  options: FormatCurrencyOptions = {}
): string {
  return formatCurrency(amount, {
    useArabicSymbol: true,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
    ...options,
  });
}

/**
 * Formats a monetary value strictly for payment gateways (Stripe, PayPal, etc.)
 * Returns a clean string with exactly 2 decimal places (e.g. "125.50").
 */
export function formatMonetaryForGateway(amount: number | string | null | undefined): string {
  return roundMoney(amount).toFixed(CURRENCY_CONFIG.decimals);
}

/**
 * Strict server-side validation for monetary parameters received in API requests
 */
export function validateMonetaryAmount(value: any, opts: { min?: number; max?: number; allowZero?: boolean } = {}): {
  valid: boolean;
  value: number;
  error?: string;
} {
  const { min = 0, max = 1000000, allowZero = true } = opts;
  if (value === null || value === undefined || value === '') {
    return { valid: false, value: 0, error: 'المبلغ المالي مطلوب (Monetary amount is required)' };
  }

  const num = typeof value === 'string' ? parseFloat(value.trim()) : Number(value);
  if (isNaN(num) || !isFinite(num)) {
    return { valid: false, value: 0, error: 'قيمة غير صالحة للمبلغ المالي (Invalid monetary format)' };
  }

  const rounded = roundMoney(num);

  if (!allowZero && rounded === 0) {
    return { valid: false, value: 0, error: 'يجب أن يكون المبلغ أكبر من صفر (Amount must be greater than zero)' };
  }

  if (rounded < min) {
    return { valid: false, value: rounded, error: `المبلغ لا يجب أن يقل عن ${min} ${CURRENCY_CONFIG.symbolArabic}` };
  }

  if (rounded > max) {
    return { valid: false, value: rounded, error: `المبلغ يتجاوز الحد الأقصى المسموح به ${max} ${CURRENCY_CONFIG.symbolArabic}` };
  }

  return { valid: true, value: rounded };
}
