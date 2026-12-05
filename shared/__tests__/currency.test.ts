/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Enterprise Currency & Financial Architecture Verification Suite
 * Ensures military-grade precision, zero floating-point drift,
 * localized ILS formatting, and gateway serialization safety.
 */

import {
  CURRENCY_CONFIG,
  roundMoney,
  addMoney,
  subMoney,
  mulMoney,
  divMoney,
  formatCurrency,
  formatPrice,
  formatMonetaryForGateway,
  validateMonetaryAmount,
} from '../currency';

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`[FAIL] ${message}: Expected "${String(expected)}", got "${String(actual)}"`);
  }
}

function assertContains(actual: string, substring: string, message: string): void {
  if (!actual.includes(substring)) {
    throw new Error(`[FAIL] ${message}: Expected string to contain "${substring}", got "${actual}"`);
  }
}

export function runCurrencyVerificationTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  const runTest = (name: string, fn: () => void) => {
    try {
      fn();
      passed++;
      // eslint-disable-next-line no-console
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed++;
      // eslint-disable-next-line no-console
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  };

  // eslint-disable-next-line no-console
  console.log('=== Enterprise Currency & Financial Architecture Verification ===');

  runTest('ILS Metadata & Configuration', () => {
    assertEqual(CURRENCY_CONFIG.code, 'ILS', 'Currency ISO Code');
    assertEqual(CURRENCY_CONFIG.symbol, '₪', 'Currency International Symbol');
    assertEqual(CURRENCY_CONFIG.symbolArabic, 'شيكل', 'Currency Arabic Symbol');
    assertEqual(CURRENCY_CONFIG.decimals, 2, 'Currency Decimals');
  });

  runTest('Financial Math Precision (No floating-point drift)', () => {
    assertEqual(roundMoney(0.1 + 0.2), 0.3, '0.1 + 0.2 rounding');
    assertEqual(roundMoney(1.005), 1.01, '1.005 half-up rounding');
    assertEqual(roundMoney('123.456'), 123.46, 'String numeric rounding');
    assertEqual(roundMoney(null), 0, 'Null check safety');
    assertEqual(addMoney(0.1, 0.2), 0.3, 'addMoney precision');
    assertEqual(addMoney(19.99, 0.01), 20.00, 'addMoney overflow check');
    assertEqual(subMoney(0.3, 0.2), 0.1, 'subMoney precision');
    assertEqual(mulMoney(19.99, 3), 59.97, 'mulMoney precision');
    assertEqual(divMoney(100, 3), 33.33, 'divMoney rounding');
    assertEqual(divMoney(50, 0), 0, 'divMoney zero divisor safety');
  });

  runTest('Localized Formatting & Display', () => {
    const formattedAr = formatCurrency(125.5);
    assertContains(formattedAr, 'شيكل', 'Arabic symbol in formatCurrency');
    
    const formattedSym = formatCurrency(125.5, { useArabicSymbol: false });
    assertContains(formattedSym, '₪', 'International symbol in formatCurrency');

    const formattedInt = formatCurrency(1900);
    assertEqual(formattedInt, '1900 شيكل', 'Integer formatting without commas or decimals');

    const priceStr = formatPrice(99);
    assertContains(priceStr, '99', 'Price value in formatPrice');
    assertContains(priceStr, 'شيكل', 'Symbol in formatPrice');
  });

  runTest('Payment Gateway Serialization & Server-Side Validation', () => {
    assertEqual(formatMonetaryForGateway(15), '15.00', 'Integer formatting for gateway');
    assertEqual(formatMonetaryForGateway(15.5), '15.50', 'One-decimal formatting for gateway');
    assertEqual(formatMonetaryForGateway(15.555), '15.56', 'Three-decimal rounding for gateway');

    const validRes = validateMonetaryAmount('150.75');
    assertEqual(validRes.valid, true, 'Valid monetary string');
    assertEqual(validRes.value, 150.75, 'Valid monetary number value');

    const invalidRes = validateMonetaryAmount('not-a-number');
    assertEqual(invalidRes.valid, false, 'Invalid monetary string validation');

    const zeroNotAllowed = validateMonetaryAmount(0, { allowZero: false });
    assertEqual(zeroNotAllowed.valid, false, 'Zero amount rejection when allowZero=false');

    const minViolation = validateMonetaryAmount(5, { min: 10 });
    assertEqual(minViolation.valid, false, 'Minimum amount violation validation');
  });

  return { passed, failed };
}

// Execute tests if invoked directly as script
const isMainModule = (typeof require !== 'undefined' && require.main === module) ||
  (typeof import.meta !== 'undefined' && import.meta.url && import.meta.url.endsWith('currency.test.ts'));

if (isMainModule) {
  const result = runCurrencyVerificationTests();
  if (result.failed > 0) {
    process.exit(1);
  }
}
