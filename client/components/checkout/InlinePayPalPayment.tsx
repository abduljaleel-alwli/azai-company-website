import React, { useRef, useState } from 'react';
import { PayPalScriptProvider, PayPalButtons, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import { CreditCard, AlertCircle, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { formatPrice, CURRENCY_CONFIG } from '@client/utils/priceUtils';

interface InlinePayPalPaymentProps {
  clientId: string | null;
  orderId: string | null;
  total: number;
  payerData?: any;
  onSuccess: (result: any) => void;
  onError: (errorMessage: string) => void;
  createOrderHandler: () => Promise<string>;
}

const PayPalButtonsInlineWrapper: React.FC<{
  createOrder: () => Promise<string>;
  onApprove: (data: any, actions: any) => Promise<any>;
  onError: (err: any) => void;
}> = ({ createOrder, onApprove, onError }) => {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();

  if (isRejected) {
    return (
      <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold border border-rose-200 flex items-start gap-2.5 text-right">
        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">فشل تحميل واجهة الدفع (PayPal)</p>
          <p className="font-normal text-rose-600 mt-0.5">يرجى التحقق من اتصالك بالإنترنت أو إيقاف أدوات حجب الإعلانات (AdBlockers).</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[140px] flex flex-col justify-center">
      {isPending && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xs z-10 rounded-xl gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-brand-accent" />
          <span className="text-slate-700 text-xs font-bold">جاري تهيئة خيارات الدفع عبر PayPal...</span>
        </div>
      )}
      <PayPalButtons
        style={{ layout: 'vertical', shape: 'rect', color: 'gold', label: 'pay', height: 44 }}
        createOrder={createOrder}
        onApprove={onApprove}
        onError={onError}
      />
    </div>
  );
};

export const InlinePayPalPayment: React.FC<InlinePayPalPaymentProps> = ({
  clientId,
  orderId,
  total,
  payerData,
  onSuccess,
  onError,
  createOrderHandler
}) => {
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const inFlightCreateOrderRef = useRef<Promise<string> | null>(null);
  const inFlightCaptureOrderRef = useRef<Promise<any> | null>(null);

  if (!clientId) {
    return (
      <div className="w-full py-8 text-center flex flex-col items-center gap-2 bg-slate-50 rounded-xl">
        <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
        <span className="text-xs text-slate-500 font-medium">جاري تجهيز وسيلة الدفع عبر PayPal...</span>
      </div>
    );
  }

  return (
    <div className="space-y-3" dir="rtl">
      <p className="text-xs text-slate-600 leading-relaxed font-medium">
        انقر على الزر أدناه لتسجيل الدخول إلى حسابك في <strong>PayPal</strong> أو إتمام الدفع ببطاقتك بأمان:
      </p>

      {paymentError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-start gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="grow">
            <span className="block font-black mb-0.5">فشل عملية الدفع</span>
            <span className="text-rose-700 font-medium leading-relaxed">{paymentError}</span>
          </div>
        </div>
      )}

      <div className="pt-1">
        <PayPalScriptProvider
          options={{
            clientId,
            currency: CURRENCY_CONFIG.code,
            components: 'buttons',
            intent: 'capture'
          }}
        >
          <PayPalButtonsInlineWrapper
            createOrder={async () => {
              if (inFlightCreateOrderRef.current) {
                return inFlightCreateOrderRef.current;
              }
              const promise = (async () => {
                try {
                  // Ensure order exists or trigger creation handler
                  let activeOrderId = orderId;
                  if (!activeOrderId) {
                    activeOrderId = await createOrderHandler();
                  }

                  const token = localStorage.getItem('token') || localStorage.getItem('guest_token');
                  const res = await fetch('/api/payment/create-order', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
                    },
                    body: JSON.stringify({ orderId: activeOrderId, gateway: 'PAYPAL', payerData })
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || 'فشل إنشاء معاملة PayPal');
                  return data.providerOrderId;
                } finally {
                  inFlightCreateOrderRef.current = null;
                }
              })();
              inFlightCreateOrderRef.current = promise;
              return promise;
            }}
            onApprove={async (data: any) => {
              if (inFlightCaptureOrderRef.current) {
                return inFlightCaptureOrderRef.current;
              }
              const token = localStorage.getItem('token') || localStorage.getItem('guest_token');
              const promise = (async () => {
                try {
                  const res = await fetch('/api/payment/capture-order', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
                    },
                    body: JSON.stringify({
                      orderId,
                      providerOrderId: data.orderID,
                      gateway: 'PAYPAL'
                    })
                  });
                  const result = await res.json();
                  if (res.ok) {
                    onSuccess(result);
                  } else {
                    let errMsg = result.error || 'حدث خطأ غير معروف أثناء خصم الدفعة';
                    if (result.code === 'COMPLIANCE_VIOLATION' || errMsg.includes('COMPLIANCE_VIOLATION')) {
                      errMsg = 'تم رفض المعاملة لأسباب تتعلق بالامتثال أو قيود PayPal.';
                    } else if (result.code === 'INSTRUMENT_DECLINED' || errMsg.includes('INSTRUMENT_DECLINED')) {
                      errMsg = 'تم رفض وسيلة الدفع من قبل البنك أو PayPal. يرجى تجربة بطاقة أخرى.';
                    }
                    setPaymentError(errMsg);
                    onError(errMsg);
                  }
                  return result;
                } finally {
                  inFlightCaptureOrderRef.current = null;
                }
              })();
              inFlightCaptureOrderRef.current = promise;
              return promise;
            }}
            onError={(err: any) => {
              console.error('PayPal Inline Error:', err);
              const errMsg = 'حدث خطأ أثناء الاتصال بخوادم PayPal. يرجى إعادة المحاولة.';
              setPaymentError(errMsg);
              onError(errMsg);
            }}
          />
        </PayPalScriptProvider>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-400 pt-1">
        <Lock className="w-3 h-3 text-emerald-600" />
        <span>دفع آمن ومحمي بالكامل عبر حماية المشتري من PayPal</span>
      </div>
    </div>
  );
};
