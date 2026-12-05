import React from 'react';
import { PaymentGateway } from '@shared/types';
import { ShieldCheck, Lock, CreditCard, Banknote } from 'lucide-react';
import { cn } from '@client/lib/utils';
import { InlineCyberSourceCard } from './InlineCyberSourceCard';
import { InlinePayPalPayment } from './InlinePayPalPayment';
import { InlineCashOnDelivery } from './InlineCashOnDelivery';

interface PaymentMethodAccordionProps {
  selectedMethod: PaymentGateway | null;
  onSelectMethod: (method: PaymentGateway) => void;
  isCybersourceEnabled: boolean;
  isPaypalEnabled: boolean;
  isCodConfigEnabled: boolean;
  isCodEligible: boolean;
  codIneligibilityReason?: string;
  orderId: string | null;
  total: number;
  payerData?: any;
  paypalClientId: string | null;
  onPaymentSuccess: (result: any) => void;
  onPaymentError: (errorMessage: string) => void;
  onPayPalCreateOrder: () => Promise<string>;
  isProcessing: boolean;
}

export const PaymentMethodAccordion: React.FC<PaymentMethodAccordionProps> = ({
  selectedMethod,
  onSelectMethod,
  isCybersourceEnabled,
  isPaypalEnabled,
  isCodConfigEnabled,
  isCodEligible,
  codIneligibilityReason,
  orderId,
  total,
  payerData,
  paypalClientId,
  onPaymentSuccess,
  onPaymentError,
  onPayPalCreateOrder,
  isProcessing
}) => {
  return (
    <div className="space-y-4" dir="rtl">
      <div className="border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-2xs divide-y divide-slate-200/80">
        {/* Option 1: Direct Bank Cards (فيزا / ماستركارد) */}
        {isCybersourceEnabled && (
          <div className={cn('transition-colors', selectedMethod === PaymentGateway.CYBERSOURCE ? 'bg-slate-50/50' : 'bg-white')}>
            <div
              onClick={() => onSelectMethod(PaymentGateway.CYBERSOURCE)}
              className="flex items-center justify-between p-4 cursor-pointer select-none hover:bg-slate-50/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                    selectedMethod === PaymentGateway.CYBERSOURCE
                      ? 'border-slate-900'
                      : 'border-slate-300 bg-white'
                  )}
                >
                  {selectedMethod === PaymentGateway.CYBERSOURCE && (
                    <div className="w-2 h-2 bg-slate-900 rounded-full" />
                  )}
                </div>

                <div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm block">
                    بطاقة بنكية (فيزا / ماستركارد)
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    دفع إلكتروني فوري وآمن عبر البنك العربي
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-bold text-blue-700 shadow-2xs">
                  Visa
                </span>
                <span className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-bold text-amber-600 shadow-2xs">
                  Mastercard
                </span>
              </div>
            </div>

            {/* Embedded Inline Card Container */}
            {selectedMethod === PaymentGateway.CYBERSOURCE && (
              <div className="p-4 sm:p-5 border-t border-slate-200 bg-white">
                <InlineCyberSourceCard
                  orderId={orderId}
                  total={total}
                  payerData={payerData}
                  onSuccess={onPaymentSuccess}
                  onError={onPaymentError}
                  isProcessing={isProcessing}
                />
              </div>
            )}
          </div>
        )}

        {/* Option 2: PayPal */}
        {isPaypalEnabled && (
          <div className={cn('transition-colors', selectedMethod === PaymentGateway.PAYPAL ? 'bg-slate-50/50' : 'bg-white')}>
            <div
              onClick={() => onSelectMethod(PaymentGateway.PAYPAL)}
              className="flex items-center justify-between p-4 cursor-pointer select-none hover:bg-slate-50/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                    selectedMethod === PaymentGateway.PAYPAL
                      ? 'border-slate-900'
                      : 'border-slate-300 bg-white'
                  )}
                >
                  {selectedMethod === PaymentGateway.PAYPAL && (
                    <div className="w-2 h-2 bg-slate-900 rounded-full" />
                  )}
                </div>

                <div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm block">
                    PayPal
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    حماية كاملة للمشتري عبر حسابك أو بطاقتك
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="px-2 py-0.5 bg-[#003087]/5 border border-[#003087]/20 rounded text-xs font-black italic tracking-tight text-[#003087]">
                  PayPal
                </span>
              </div>
            </div>

            {/* Embedded Inline PayPal Container */}
            {selectedMethod === PaymentGateway.PAYPAL && (
              <div className="p-4 sm:p-5 border-t border-slate-200 bg-white">
                <InlinePayPalPayment
                  clientId={paypalClientId}
                  orderId={orderId}
                  total={total}
                  payerData={payerData}
                  onSuccess={onPaymentSuccess}
                  onError={onPaymentError}
                  createOrderHandler={onPayPalCreateOrder}
                />
              </div>
            )}
          </div>
        )}

        {/* Option 3: Cash On Delivery (COD) */}
        {isCodConfigEnabled && (
          <div
            className={cn(
              'transition-colors',
              !isCodEligible
                ? 'opacity-60 bg-slate-50/50 cursor-not-allowed'
                : selectedMethod === PaymentGateway.COD
                ? 'bg-slate-50/50'
                : 'bg-white'
            )}
          >
            <div
              onClick={() => {
                if (isCodEligible) onSelectMethod(PaymentGateway.COD);
              }}
              className={cn(
                'flex items-center justify-between p-4 select-none transition-colors',
                isCodEligible ? 'cursor-pointer hover:bg-slate-50/80' : 'cursor-not-allowed'
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                    !isCodEligible
                      ? 'border-slate-300 bg-slate-200'
                      : selectedMethod === PaymentGateway.COD
                      ? 'border-slate-900'
                      : 'border-slate-300 bg-white'
                  )}
                >
                  {selectedMethod === PaymentGateway.COD && isCodEligible && (
                    <div className="w-2 h-2 bg-slate-900 rounded-full" />
                  )}
                </div>

                <div>
                  <span
                    className={cn(
                      'font-bold text-xs sm:text-sm block',
                      !isCodEligible ? 'text-slate-400' : 'text-slate-900'
                    )}
                  >
                    الدفع عند الاستلام
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    {!isCodEligible
                      ? 'متاح حصرياً للمنتجات المادية القابلة للشحن'
                      : 'السداد نقداً أو بجهاز الدفع الإلكتروني عند وصول المندوب'}
                  </span>
                </div>
              </div>

              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-full shrink-0">
                نقداً / بطاقة
              </span>
            </div>

            {selectedMethod === PaymentGateway.COD && (
              <div className="p-4 sm:p-5 border-t border-slate-200 bg-white">
                <InlineCashOnDelivery
                  isEligible={isCodEligible}
                  ineligibilityReason={codIneligibilityReason}
                  total={total}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium pt-1">
        <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
        <span>بيانات الدفع مشفرة بأعلى معايير الأمان المصرفي ولا نقوم بتخزين أي أرقام بطاقات على خوادمنا.</span>
      </div>
    </div>
  );
};
