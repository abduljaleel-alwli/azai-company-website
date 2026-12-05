import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Tag, 
  Check, 
  Loader2, 
  Lock, 
  Truck, 
  GraduationCap, 
  Package, 
  Plus, 
  Minus, 
  Trash2, 
  ShieldCheck, 
  Sparkles,
  X
} from 'lucide-react';
import { formatPrice } from '@client/utils/priceUtils';
import { CartItem, PaymentGateway } from '@shared/types';
import { cn, normalizeImageUrl } from '@client/lib/utils';

export interface OrderSummaryCardProps {
  items: CartItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  grandTotal: number;
  couponCode: string;
  couponApplied: boolean;
  couponLoading: boolean;
  couponError: string | null;
  onCouponChange: (code: string) => void;
  onApplyCoupon: () => void;
  onRemoveCoupon: () => void;
  onSubmitOrder: () => void;
  isSubmitting: boolean;
  selectedGateway: PaymentGateway | null;
  freeShippingThreshold?: number;
  taxRate?: number;
  taxInclusive?: boolean;
  onUpdateQty?: (itemId: string, newQty: number) => void;
  onRemoveItem?: (itemId: string) => void;
}

const DEFAULT_PRODUCT_IMAGE = 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=400&q=80';
const DEFAULT_COURSE_IMAGE = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=400&q=80';

const SummaryItemThumbnail: React.FC<{
  src?: string;
  alt: string;
  isCourse: boolean;
}> = ({ src, alt, isCourse }) => {
  const fallback = isCourse ? DEFAULT_COURSE_IMAGE : DEFAULT_PRODUCT_IMAGE;
  const initialSrc = normalizeImageUrl(src) || fallback;
  const [imgSrc, setImgSrc] = useState<string>(initialSrc);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    const normalized = normalizeImageUrl(src);
    if (normalized) {
      setImgSrc(normalized);
      setHasError(false);
    } else {
      setImgSrc(fallback);
      setHasError(false);
    }
  }, [src, fallback]);

  const handleImageError = () => {
    if (imgSrc !== fallback) {
      setImgSrc(fallback);
    } else {
      setHasError(true);
    }
  };

  if (hasError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
        {isCourse ? (
          <GraduationCap className="w-5 h-5 text-stone-500" />
        ) : (
          <Package className="w-5 h-5 text-stone-400" />
        )}
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={handleImageError}
      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
      loading="eager"
    />
  );
};


export const OrderSummaryCard: React.FC<OrderSummaryCardProps> = ({
  items,
  subtotal,
  discount,
  shipping,
  tax,
  grandTotal,
  couponCode,
  couponApplied,
  couponLoading,
  couponError,
  onCouponChange,
  onApplyCoupon,
  onRemoveCoupon,
  onSubmitOrder,
  isSubmitting,
  selectedGateway,
  freeShippingThreshold = 0,
  taxRate = 0,
  taxInclusive = false,
  onUpdateQty,
  onRemoveItem
}) => {
  const [showPromoInput, setShowPromoInput] = useState<boolean>(Boolean(couponApplied));
  
  const hasPhysicalItems = items.some(
    (i) => i.itemType === 'PRODUCT' || (i as any).productId || (i as any).product
  );
  const remainingForFreeShipping = freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : 0;
  const totalItemCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  return (
    <div className="space-y-4" dir="rtl">
      {/* Clean Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">
            ملخص السلة
          </h3>
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
            {totalItemCount} {totalItemCount === 1 ? 'عنصر' : 'عناصر'}
          </span>
        </div>
        <span className="text-sm font-black text-slate-900">
          {formatPrice(grandTotal)}
        </span>
      </div>

      {/* Item List with Shopify-style squircle thumbnails */}
      <div className="space-y-3 max-h-80 overflow-y-auto pr-0.5">
        {items.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs font-medium">
            سلة المشتريات فارغة
          </div>
        ) : (
          items.map((item, index) => {
            const isCourse = item.itemType === 'COURSE' || (item as any).courseId;
            const itemTitle = (item as any).name || (item as any).title || (item as any).product?.name || (isCourse ? 'دورة تدريبية' : 'منتج');
            const itemPrice = Number(item.price) || 0;
            const itemQty = Math.max(1, Number(item.quantity) || 1);
            const itemId = String(item.id || (item as any).productId || (item as any).courseId);
            const itemImage = (item as any).image || 
              (item as any).product?.image || 
              ((item as any).product?.images && (item as any).product.images[0]) || 
              (item as any).thumbnail || 
              (item as any).courseDetails?.thumbnail;

            return (
              <div
                key={itemId || index}
                className="flex items-start gap-3 py-1.5 transition-colors"
              >
                {/* Thumbnail with floating pill badge */}
                <div className="relative w-14 h-14 rounded-xl bg-white border border-slate-200/80 overflow-visible shrink-0 shadow-2xs">
                  <div className="w-full h-full rounded-xl overflow-hidden bg-stone-50 flex items-center justify-center">
                    <SummaryItemThumbnail
                      src={itemImage}
                      alt={itemTitle}
                      isCourse={Boolean(isCourse)}
                    />
                  </div>
                  {itemQty > 1 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 bg-slate-800 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 shadow-xs ring-2 ring-white select-none">
                      {itemQty}
                    </span>
                  )}
                </div>

                {/* Details & Live Quantity Controls */}
                <div className="grow min-w-0">
                  <h4 className="text-xs font-semibold text-slate-900 truncate leading-snug" title={itemTitle}>
                    {itemTitle}
                  </h4>
                  
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={cn(
                      "text-[10px] font-medium px-1.5 py-0.2 rounded-sm",
                      isCourse ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"
                    )}>
                      {isCourse ? 'رقمي' : 'شحن'}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {formatPrice(itemPrice)}
                    </span>
                  </div>

                  {/* Quantity Stepper & Remove Button */}
                  {onUpdateQty && !isCourse && (
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden shadow-2xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (itemQty > 1) {
                              onUpdateQty(itemId, itemQty - 1);
                            } else if (onRemoveItem) {
                              onRemoveItem(itemId);
                            }
                          }}
                          className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          title={itemQty === 1 ? 'حذف' : 'إنقاص'}
                        >
                          {itemQty === 1 ? <Trash2 className="w-3 h-3 text-rose-500" /> : <Minus className="w-3 h-3" />}
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-slate-800 select-none">
                          {itemQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(itemId, itemQty + 1)}
                          className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="زيادة"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {onRemoveItem && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(itemId)}
                          className="text-[11px] text-slate-400 hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-0.5"
                        >
                          <span>إزالة</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Line Total */}
                <div className="text-left shrink-0 pt-0.5">
                  <span className="text-xs font-bold text-slate-900">
                    {formatPrice(itemPrice * itemQty)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Free Shipping Progress Indicator (Shopify Standard) */}
      {hasPhysicalItems && freeShippingThreshold > 0 && (
        <div className="p-3 bg-white border border-slate-200/80 rounded-xl space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
            <span className="flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-slate-600" />
              {remainingForFreeShipping > 0
                ? `أضف بقيمة ${formatPrice(remainingForFreeShipping)} للشحن المجاني`
                : 'تهانينا! طلبيتك مؤهلة للشحن المجاني'}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 transition-all duration-300 rounded-full"
              style={{
                width: `${Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))}%`
              }}
            />
          </div>
        </div>
      )}

      {/* Coupon Code Input (Shopify Signature Single-Row Field) */}
      <div className="pt-2 border-t border-slate-200/80">
        {!showPromoInput && !couponApplied ? (
          <button
            type="button"
            onClick={() => setShowPromoInput(true)}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 py-1 transition-colors cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>إضافة كود خصم أو قسيمة ترويجية</span>
          </button>
        ) : (
          <div className="space-y-2 animate-in fade-in duration-150">
            <div className="flex gap-2">
              <div className="relative grow">
                <input
                  type="text"
                  disabled={couponApplied || couponLoading}
                  value={couponCode}
                  onChange={(e) => onCouponChange(e.target.value.toUpperCase())}
                  placeholder="رمز الكوبون..."
                  className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 bg-white font-mono uppercase focus:outline-hidden focus:border-slate-900 focus:ring-1 focus:ring-slate-900/10 font-bold transition-all text-slate-900"
                />
              </div>
              {couponApplied ? (
                <button
                  type="button"
                  onClick={onRemoveCoupon}
                  className="h-10 px-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold transition-all border border-rose-200 shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إزالة</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!couponCode.trim() || couponLoading}
                  onClick={onApplyCoupon}
                  className="h-10 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  {couponLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'تطبيق'}
                </button>
              )}
            </div>

            {couponError && (
              <p className="text-[11px] font-medium text-rose-600 animate-in fade-in">{couponError}</p>
            )}
            {couponApplied && (
              <div className="flex items-center justify-between p-2 bg-emerald-50/80 border border-emerald-200 rounded-lg text-[11px] font-semibold text-emerald-800">
                <span className="flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600" />
                  <span>الكوبون نشط ({couponCode})</span>
                </span>
                <span className="font-bold">-{formatPrice(discount)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pricing Breakdown (Apple & Shopify Minimalist Balance) */}
      <div className="space-y-2 pt-3 border-t border-slate-200/80 text-xs text-slate-600 font-medium">
        <div className="flex items-center justify-between">
          <span>المجموع الفرعي</span>
          <span className="font-semibold text-slate-900">{formatPrice(subtotal)}</span>
        </div>

        {discount > 0 && (
          <div className="flex items-center justify-between text-emerald-700 font-semibold">
            <span>الخصم</span>
            <span>-{formatPrice(discount)}</span>
          </div>
        )}

        {hasPhysicalItems && (
          <div className="flex items-center justify-between">
            <span>الشحن والتوصيل</span>
            <span className="font-semibold text-slate-900">
              {shipping === 0 ? (
                <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-bold text-[11px]">شحن مجاني</span>
              ) : (
                formatPrice(shipping)
              )}
            </span>
          </div>
        )}

        {taxRate > 0 && (
          <div className="flex items-center justify-between text-slate-500 text-[11px]">
            <span>
              ضريبة القيمة المضافة ({taxRate}%) {taxInclusive ? '(مشمولة)' : ''}
            </span>
            <span>{formatPrice(tax)}</span>
          </div>
        )}

        <div className="flex items-baseline justify-between pt-3 border-t border-slate-200">
          <div>
            <span className="text-sm font-bold text-slate-900 block">الإجمالي الكلي</span>
            <span className="text-[10px] text-slate-400 font-medium block">
              {taxInclusive ? 'شامل الضريبة والشحن' : 'النهائي شامل التوصيل'}
            </span>
          </div>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {formatPrice(grandTotal)}
          </span>
        </div>
      </div>

      {/* COD Confirmation CTA if Cash on Delivery is selected */}
      {selectedGateway === PaymentGateway.COD && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmitOrder}
          className="w-full h-12 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري تأكيد الطلب...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>تأكيد الطلب الآن (الدفع عند الاستلام)</span>
            </>
          )}
        </button>
      )}

      {/* Understated Trust Signals (Apple / Shopify Minimalist Footer) */}
      <div className="pt-3 border-t border-slate-200/80 grid grid-cols-3 gap-1.5 text-center select-none">
        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-200/60">
          <Lock className="w-3.5 h-3.5 text-slate-700 mx-auto mb-1" />
          <span className="block text-[10px] font-bold text-slate-700 leading-tight">دفع آمن</span>
          <span className="block text-[9px] text-slate-400">حماية كاملة</span>
        </div>
        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-200/60">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-700 mx-auto mb-1" />
          <span className="block text-[10px] font-bold text-slate-700 leading-tight">ضمان الجودة</span>
          <span className="block text-[9px] text-slate-400">معتمد 100%</span>
        </div>
        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-200/60">
          <Sparkles className="w-3.5 h-3.5 text-slate-700 mx-auto mb-1" />
          <span className="block text-[10px] font-bold text-slate-700 leading-tight">سعر شفاف</span>
          <span className="block text-[9px] text-slate-400">بدون رسوم خفية</span>
        </div>
      </div>
    </div>
  );
};
