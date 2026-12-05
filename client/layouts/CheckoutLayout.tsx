import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useStore } from '@client/context/StoreContext';
import { 
  HelpCircle, 
  X, 
  FileText, 
  RefreshCw, 
  AlertTriangle,
  Phone,
  Mail,
  CheckCircle2
} from 'lucide-react';
import { cn } from '@client/lib/utils';
import { Portal } from '@client/components/Portal';

export const CheckoutLayout: React.FC = () => {
  const { settings, cart } = useStore();
  const navigate = useNavigate();

  // Policy & Support Modals
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | 'refund' | 'support' | null>(null);
  
  // Exit Confirmation Dialog
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [pendingNavigationPath, setPendingNavigationPath] = useState<string | null>(null);

  // Exit intent & accidental unload protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (cart.length > 0) {
        e.preventDefault();
        e.returnValue = 'هل أنت متأكد من مغادرة صفحة الدفع؟ قد تفقد البيانات المدخلة.';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [cart.length]);

  const confirmExit = () => {
    setShowExitConfirm(false);
    if (pendingNavigationPath) {
      navigate(pendingNavigationPath);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f9fafa] text-slate-900 font-sans selection:bg-slate-900 selection:text-white" dir="rtl">
      {/* ========================================================================= */}
      {/* ISOLATED CHECKOUT MAIN CONTAINER (Focus Mode) */}
      {/* ========================================================================= */}
      <main className="grow flex flex-col justify-start bg-[#f9fafa]">
        <Outlet />
      </main>

      {/* ========================================================================= */}
      {/* 3. MINIMALIST FOOTER (Essential Policies, Zero Navigation Leaks) */}
      {/* ========================================================================= */}
      <footer className="border-t border-slate-200 bg-white py-6 mt-auto text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right">
          {/* Copyright */}
          <p className="font-medium text-slate-400">
            © {new Date().getFullYear()} {settings?.siteName || 'المنصة'}. جميع الحقوق محفوظة.
          </p>

          {/* In-Place Policy Modals Triggers */}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              سياسة الخصوصية
            </button>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => setActiveModal('terms')}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              شروط الخدمة
            </button>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => setActiveModal('refund')}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              سياسة الاسترجاع والإلغاء
            </button>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => setActiveModal('support')}
              className="text-slate-900 font-bold hover:underline flex items-center gap-1 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-600" />
              <span>المساعدة والدعم</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* 4. EXIT CONFIRMATION DIALOG (Protects Unsubmitted State) */}
      {/* ========================================================================= */}
      {showExitConfirm && (
        <Portal>
          <div className="fixed inset-0 z-[99995] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200" dir="rtl">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full shadow-xl space-y-4 animate-in zoom-in-95 duration-200">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="grow space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    هل تريد مغادرة صفحة الدفع؟
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed font-medium">
                    سيتم الاحتفاظ بمحتويات سلتك لتتمكن من إتمام طلبك في أي وقت، ولكن قد تفقد أي بيانات قمت بكتابتها في النموذج الحالي.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  البقاء وإتمام الدفع
                </button>
                <button
                  type="button"
                  onClick={confirmExit}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-all shadow-xs cursor-pointer"
                >
                  العودة إلى السلة
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      {/* ========================================================================= */}
      {/* 5. IN-PLACE POLICY MODALS (Zero Navigation Leaks) */}
      {/* ========================================================================= */}
      {activeModal && (
        <Portal>
          <div className="fixed inset-0 z-[99995] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200" dir="rtl">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {activeModal === 'privacy' && 'سياسة الخصوصية وسرية المعلومات'}
                  {activeModal === 'terms' && 'شروط وأحكام الخدمة'}
                  {activeModal === 'refund' && 'سياسة الاسترجاع وضمان الجودة'}
                  {activeModal === 'support' && 'فريق المساعدة وخدمة العملاء'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="overflow-y-auto space-y-3 text-xs text-slate-600 leading-relaxed pr-1 grow font-medium">
              {activeModal === 'privacy' && (
                <>
                  <p>
                    نحن في <strong>{settings?.siteName || 'المنصة'}</strong> نلتزم التزاماً تاماً بحماية خصوصيتك وسرية بياناتك الشخصية والمالية.
                  </p>
                  <ul className="list-disc list-inside space-y-1.5 text-slate-700">
                    <li>يتم تشفير كافة معلومات الدفع وبطاقات الائتمان عبر بروتوكول SSL/TLS 256-bit المعتمد مصرفياً.</li>
                    <li>لا نقوم بحفظ أو تسجيل بيانات بطاقتك الائتمانية أو رمز الأمان (CVV) على خوادمنا بأي شكل من الأشكال.</li>
                    <li>تُستخدم بيانات التواصل (الاسم، البريد، الهاتف) حصراً لتأكيد الطلب وإرسال الفواتير وتوفير الوصول الرقمي.</li>
                  </ul>
                </>
              )}

              {activeModal === 'terms' && (
                <>
                  <p>
                    بإتمامك لعملية الشراء، فإنك توافق على الشروط والأحكام الخاصة بمنصتنا:
                  </p>
                  <ul className="list-disc list-inside space-y-1.5 text-slate-700">
                    <li>يتم تسليم الدورات والمنتجات الرقمية فورياً إلى حسابك المسجل فور نجاح عملية الدفع.</li>
                    <li>يتحمل العميل مسؤولية التأكد من صحة بيانات التوصيل ورقم الهاتف للمنتجات المادية.</li>
                    <li>جميع المعاملات المالية بالشيكل (ILS ₪) أو ما يعادله وفق العملة المعروضة.</li>
                  </ul>
                </>
              )}

              {activeModal === 'refund' && (
                <>
                  <p>
                    نضمن لك حق الاسترجاع والاستبدال وفق المعايير التجارية المعتمدة:
                  </p>
                  <ul className="list-disc list-inside space-y-1.5 text-slate-700">
                    <li><strong>المنتجات المادية:</strong> يحق لك استرجاع أو استبدال المنتج خلال 14 يوماً من الاستلام بحالته الأصلية.</li>
                    <li><strong>الدورات التدريبية الرقمية:</strong> ضمان ذهبي للاسترجاع خلال 7 أيام من الشراء في حال عدم مشاهدة أكثر من 20% من المحتوى.</li>
                    <li>تتم معالجة المبالغ المستردة مباشرة إلى وسيلة الدفع الأصلية خلال 3-5 أيام عمل.</li>
                  </ul>
                </>
              )}

              {activeModal === 'support' && (
                <div className="space-y-3">
                  <p>
                    هل تواجه أي صعوبة في إتمام الطلب؟ فريق خدمة العملاء متاح لمساعدتك فوراً:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {settings?.phone && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>الهاتف / واتساب:</span>
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 block" dir="ltr">
                          {settings.phone}
                        </span>
                      </div>
                    )}
                    {settings?.email && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-blue-600" />
                          <span>البريد الإلكتروني:</span>
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 block truncate" dir="ltr">
                          {settings.email}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-[11px] font-medium border border-emerald-200/60 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>ساعات العمل والدعم المباشر: طوال أيام الأسبوع على مدار الساعة</span>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
              >
                فهمت، العودة للدفع
              </button>
            </div>
          </div>
        </div>
      </Portal>
    )}
  </div>
);
};
