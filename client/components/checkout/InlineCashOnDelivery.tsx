import React from 'react';
import { Wallet, Truck, CheckCircle2, AlertTriangle, ShieldCheck, Banknote } from 'lucide-react';
import { formatPrice } from '@client/utils/priceUtils';

interface InlineCashOnDeliveryProps {
  isEligible: boolean;
  ineligibilityReason?: string;
  total: number;
}

export const InlineCashOnDelivery: React.FC<InlineCashOnDeliveryProps> = ({
  isEligible,
  ineligibilityReason,
  total
}) => {
  if (!isEligible) {
    return (
      <div className="p-4 bg-amber-50/90 border border-amber-200/90 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 font-medium animate-in fade-in" dir="rtl">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="grow space-y-1">
          <span className="font-bold block">الدفع عند الاستلام غير متاح للسلة الحالية</span>
          <p className="text-[11px] text-amber-800 leading-relaxed">
            {ineligibilityReason || 'خيار الدفع عند الاستلام متاح حصرياً للمنتجات المادية القابلة للشحن (100%). تحتوي سلتك على دورات أو اشتراكات رقمية تتطلب الدفع الإلكتروني الفوري.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-3" dir="rtl">
      <div className="p-4 bg-emerald-50/50 border border-emerald-200/80 rounded-xl space-y-2">
        <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
          <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>الدفع نقداً أو بالبطاقة عند وصول المندوب</span>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          سيقوم مندوب التوصيل بتسليم الطلب إليك مباشرة في العنوان المحدد، ويمكنك معاينة المنتجات وسداد المبلغ الإجمالي <span className="font-bold text-slate-900">{formatPrice(total)}</span> نقدياً أو عبر جهاز نقاط البيع المحمول.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-600">
        <div className="flex items-center gap-1.5 p-2 bg-slate-50 rounded-lg border border-slate-200/60">
          <Truck className="w-3.5 h-3.5 text-brand-accent shrink-0" />
          <span>توصيل سريع وموثوق</span>
        </div>
        <div className="flex items-center gap-1.5 p-2 bg-slate-50 rounded-lg border border-slate-200/60">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>معاينة قبل الاستلام</span>
        </div>
      </div>
    </div>
  );
};
