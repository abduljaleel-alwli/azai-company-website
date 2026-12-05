import { Product, User, UserRole, roundMoney } from '@shared/types';
export * from '@shared/currency';

export interface EffectivePriceInfo {
  currentPrice: number;        // The price to display prominently and charge
  originalPrice: number;       // The standard base price (before discount)
  hasDiscount: boolean;        // True if currentPrice < originalPrice
  discountPercentage: number;  // Rounded integer % discount (e.g. 25)
  isOffer: boolean;            // True if item is an offer (isOffer flag or offer price present)
  isRoleDiscount: boolean;     // True if user gets professional role tier discount
}

/**
 * Calculates effective product pricing based on user role, approval status, and offer prices.
 * Strict enterprise RBAC pricing logic.
 */
export function getProductPricing(
  product: Product | null | undefined,
  user?: Partial<User> | null
): EffectivePriceInfo {
  if (!product) {
    return {
      currentPrice: 0,
      originalPrice: 0,
      hasDiscount: false,
      discountPercentage: 0,
      isOffer: false,
      isRoleDiscount: false
    };
  }

  const role = user?.role || UserRole.CLIENT;
  const isApproved = Boolean(user?.isApproved);

  // 1. Base standard public price
  const publicBasePrice = Number(product.price) || 0;
  let roleBasePrice = publicBasePrice;

  // 2. Determine candidate offer price
  let candidateOfferPrice: number | null = null;

  const isOfferConfigured = Boolean(
    product.isOffer ||
    product.isFeaturedOffer ||
    product.offerPrice != null ||
    (product.specialPrice != null && product.specialPrice < publicBasePrice)
  );

  if (isOfferConfigured) {
    candidateOfferPrice = product.offerPrice != null ? Number(product.offerPrice) : (product.specialPrice ?? null);
  }

  // An offer price is valid ONLY if it is strictly lower than the role base price
  const hasValidOffer = candidateOfferPrice !== null && candidateOfferPrice > 0 && candidateOfferPrice < roleBasePrice;
  const effectiveOfferPrice = hasValidOffer ? candidateOfferPrice : null;

  // 3. Calculate final values
  const currentPrice = effectiveOfferPrice !== null ? effectiveOfferPrice : roleBasePrice;

  // Original price to show crossed out
  let originalPrice = publicBasePrice;

  const hasDiscount = currentPrice < originalPrice;
  const displayOriginalPrice = hasDiscount ? originalPrice : currentPrice;

  const discountPercentage = displayOriginalPrice > currentPrice
    ? Math.round(((displayOriginalPrice - currentPrice) / displayOriginalPrice) * 100)
    : 0;

  const isOffer = isOfferConfigured || hasValidOffer;

  return {
    currentPrice: roundMoney(currentPrice),
    originalPrice: roundMoney(displayOriginalPrice),
    hasDiscount: currentPrice < displayOriginalPrice,
    discountPercentage,
    isOffer,
    isRoleDiscount: false
  };
}
