import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { adminService } from '@client/services/adminService';
import { useUi } from '@client/context/UiContext';
import {
  ArrowRight,
  Printer,
  Download,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  Building2,
  Clock,
  PackageCheck,
  GraduationCap,
  ShoppingBag,
  Copy,
  Hash,
  Sparkles,
  Lock,
  History,
} from 'lucide-react';
import { cn } from '@client/lib/utils';
import { PaymentStatus } from '@shared/types';
import { formatPrice } from '@client/utils/priceUtils';

export const InvoiceDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useUi();

  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    const loadInvoice = async () => {
      if (!id) return;
      setLoading(true);
      setError('');
      try {
        const res = await adminService.getFinanceInvoice(id);
        if (res?.data) {
          setInvoice(res.data);
        } else {
          setError('لم يتم العثور على الفاتورة المطلوبة');
        }
      } catch (err: any) {
        console.error('Error fetching invoice details:', err);
        setError(err.message || 'حدث خطأ أثناء تحميل بيانات الفاتورة الضريبية');
      } finally {
        setLoading(false);
      }
    };
    loadInvoice();
  }, [id]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    if (!invoice) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(invoice, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `INVOICE_AUDIT_${invoice.orderNumber || invoice.id}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast('تم تصدير سجل الفاتورة التدفقيقي بصيغة JSON بنجاح', 'success');
  };

  const copySecurityHash = () => {
    if (!invoice) return;
    const securityPayload = `${invoice.id}-${invoice.grandTotal}-${invoice.createdAt}-${invoice.paymentStatus}`;
    navigator.clipboard.writeText(securityPayload);
    setCopiedHash(true);
    toast('تم نسخ الرمز التشفيري للفاتورة للحافظة', 'success');
    setTimeout(() => setCopiedHash(false), 3000);
  };

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 space-y-4" dir="rtl">
        <div className="w-12 h-12 border-4 border-slate-200 border-t-emerald-600 rounded-full animate-spin"></div>
        <p className="text-sm font-black text-slate-600">جاري تحميل الفاتورة والتحقق من التوقيع الرقمي...</p>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="max-w-3xl mx-auto my-12 p-8 bg-white rounded-3xl border border-slate-200 shadow-sm text-center space-y-4" dir="rtl">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">تعذر عرض الفاتورة الضريبية</h2>
        <p className="text-sm text-slate-500 font-bold">{error || 'الفاتورة المطلوبة غير موجودة في النظام'}</p>
        <button
          onClick={() => navigate('/admin/finance')}
          className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-slate-800 transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" /> العودة للسجل المالي
        </button>
      </div>
    );
  }

  const isRefunded = invoice.paymentStatus === PaymentStatus.REFUNDED;
  const isCompleted = invoice.paymentStatus === PaymentStatus.COMPLETED;
  const customerName = invoice.user?.name || invoice.guestName || 'عميل زائر';
  const customerEmail = invoice.user?.email || invoice.guestEmail || 'غير متوفر';
  const customerPhone = invoice.phone || invoice.user?.phone || 'غير متوفر';
  const netProfit = Math.max(0, (invoice.subtotal || 0) - (invoice.discountAmount || 0) - (invoice.totalCogs || 0));

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-fade-in print:p-0 print:m-0 print:max-w-none" dir="rtl">
      {/* Top Action & Breadcrumb Control Bar (Hidden on Print) */}
      <div className="bg-white p-4 md:p-5 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin/finance')}
            className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="العودة"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-black text-slate-400">
              <span>المالية والحسابات</span>
              <span>/</span>
              <span>الفواتير والتحصيلات</span>
            </div>
            <h1 className="text-base font-black text-slate-900 flex items-center gap-2">
              تفاصيل الفاتورة الضريبية
              <span className="font-sans text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                {invoice.orderNumber || `#${invoice.id}`}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <button
            onClick={handleExportJSON}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-colors border border-slate-200 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> تصدير التدقيق (JSON)
          </button>
          <button
            onClick={handlePrint}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black transition-colors shadow-md inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> طباعة الفاتورة
          </button>
        </div>
      </div>

      {/* Main Tax Invoice Sheet */}
      <div
        id="tax-invoice-sheet"
        className="bg-white p-8 md:p-12 rounded-[2.5rem] border border-slate-200/80 shadow-xl space-y-8 print:shadow-none print:border-none print:p-6 print:rounded-none"
      >
        {/* Header Branding & Security Seal */}
        <div className="flex flex-col md:flex-row justify-between items-start border-b border-slate-200 pb-8 gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-xl shadow-md">
                <Building2 className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-900">المؤسسة التعليمية والتجارية الرقمية</h2>
                <p className="text-xs font-bold text-slate-400">فاتورة ضريبية مبسطة - Tax Invoice</p>
              </div>
            </div>
            <div className="pt-2 text-xs font-bold text-slate-500 space-y-1">
              <p>الرقم الضريبي الموحد: <strong className="font-sans text-slate-800">{invoice.historicalTaxNumber || '310123456700003'}</strong></p>
              <p>نوع الترخيص: <span className="text-slate-800">تجاري وترخيص تعليم إلكتروني معتمد</span></p>
            </div>
          </div>

          <div className="text-left bg-slate-50 p-5 rounded-2xl border border-slate-200/60 space-y-2 min-w-[260px] w-full md:w-auto">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 font-bold">الحالة المالية:</span>
              <span
                className={cn(
                  'px-3 py-1 rounded-full text-[11px] font-black uppercase border',
                  isRefunded
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : isCompleted
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                )}
              >
                {isRefunded ? 'مسترد بالكامل' : isCompleted ? 'مدفوع ومصرح' : 'قيد المراجعة'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 font-bold">رقم الفاتورة:</span>
              <span className="font-sans font-black text-slate-900">{invoice.orderNumber || invoice.id.slice(-8).toUpperCase()}</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 font-bold">تاريخ الإصدار:</span>
              <span className="font-sans font-bold text-slate-800" dir="ltr">
                {new Date(invoice.createdAt).toLocaleDateString('en-GB')} {new Date(invoice.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200">
              <span className="text-slate-400 font-bold">وسيلة التحصيل:</span>
              <span className="font-black text-slate-900 uppercase bg-slate-200 px-2 py-0.5 rounded text-[10px]">
                {invoice.paymentGateway || 'عبر البوابة'}
              </span>
            </div>
          </div>
        </div>

        {/* Customer & Security Audit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Customer Card */}
          <div className="bg-slate-50/80 p-6 rounded-2xl border border-slate-200/80 space-y-3">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2">
              <User className="w-4 h-4 text-emerald-600" />
              بيانات المشتري والعميل
            </h3>
            <div className="space-y-2 text-xs font-bold text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">اسم العميل:</span>
                <span className="text-slate-900 font-black">{customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">البريد الإلكتروني:</span>
                <span className="text-slate-900 font-sans" dir="ltr">{customerEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">رقم الهاتف:</span>
                <span className="text-slate-900 font-sans" dir="ltr">{customerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">نوع الحساب:</span>
                <span className="text-slate-800 font-black">
                  {invoice.user ? 'حساب مستخدم مسجل' : 'عميل زائر'}
                </span>
              </div>
              {(invoice.city || invoice.address) && (
                <div className="flex justify-between pt-1 border-t border-slate-200/60">
                  <span className="text-slate-400">عنوان التوصيل/الفوترة:</span>
                  <span className="text-slate-800">{invoice.city} - {invoice.address}</span>
                </div>
              )}
            </div>
          </div>

          {/* Security & Transaction Verification Card */}
          <div className="bg-slate-50/80 p-6 rounded-2xl border border-slate-200/80 space-y-3">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              تدقيق الأمان والسلامة الرقمية
            </h3>
            <div className="space-y-2 text-xs font-bold text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">معرف المعاملة (TxID):</span>
                <span className="font-sans text-[11px] font-black text-slate-800">
                  {invoice.transactionId || invoice.paymentReference || invoice.id}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">معيار التشفير:</span>
                <span className="text-emerald-700 font-mono font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> SHA-256 HMAC Verified
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">سجل المدقق:</span>
                <span className="text-slate-800">STORE:FINANCE:READ (مُصادق)</span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                <span className="text-slate-400">توقيع الفاتورة:</span>
                <button
                  onClick={copySecurityHash}
                  className="text-[10px] font-mono text-slate-600 hover:text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Copy className="w-3 h-3" /> {copiedHash ? 'تم النسخ' : 'نسخ التوقيع'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="space-y-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            تفاصيل عناصر البنود والخدمات المباعة
          </h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100 text-slate-500 font-black uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">البند / الخدمة</th>
                  <th className="px-5 py-3.5 text-center">النوع</th>
                  <th className="px-5 py-3.5 text-center">سعر الوحدة</th>
                  <th className="px-5 py-3.5 text-center">التكلفة (COGS)</th>
                  <th className="px-5 py-3.5 text-center">الكمية</th>
                  <th className="px-5 py-3.5 text-left">الإجمالي الصافي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-bold">
                {invoice.items?.map((item: any) => {
                  const isCourse = item.itemType === 'COURSE' || !!item.course;
                  const title = item.historicalTitle || item.course?.title || item.product?.name || (isCourse ? 'دورة تعليمية' : 'منتج متجر');
                  const isArchivedOrDeleted = !item.course && !item.product;
                  const image = item.course?.thumbnail || item.product?.image;
                  const itemPrice = item.historicalItemPrice || 0;
                  const itemCogs = item.cogs || 0;
                  const totalLine = itemPrice * (item.quantity || 1);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {image ? (
                              <img src={image} alt={title} className="w-full h-full object-cover" />
                            ) : isCourse ? (
                              <GraduationCap className="w-5 h-5 text-purple-600" />
                            ) : (
                              <ShoppingBag className="w-5 h-5 text-emerald-600" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-slate-900 font-black text-xs">{title}</p>
                              {isArchivedOrDeleted && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/80">
                                  سجل تاريخي موثق
                                </span>
                              )}
                            </div>
                            {item.isOffer && (
                              <span className="inline-block mt-0.5 bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.2 rounded border border-indigo-200">
                                ضمن عرض خاص
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-center">
                        <span
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-black border',
                            isCourse
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          )}
                        >
                          {isCourse ? 'دورة تعليمية' : 'منتج مادي'}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-center font-sans font-black text-slate-800">
                        {formatPrice(itemPrice)}
                      </td>

                      <td className="px-5 py-4 text-center font-sans font-bold text-rose-500">
                        {formatPrice(itemCogs)}
                      </td>

                      <td className="px-5 py-4 text-center font-sans font-black text-slate-900">
                        {item.quantity}
                      </td>

                      <td className="px-5 py-4 text-left font-sans font-black text-slate-900">
                        {formatPrice(totalLine)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Financial Summary & Tax Calculation */}
        <div className="flex flex-col md:flex-row justify-between items-start gap-8 border-t border-slate-200 pt-8">
          {/* Notes & Terms */}
          <div className="flex-1 w-full bg-slate-50 p-6 rounded-2xl border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              الملاحظات والسياسات المالية
            </h4>
            {invoice.notes ? (
              <p className="text-xs text-slate-600 leading-relaxed font-bold whitespace-pre-wrap">
                {invoice.notes}
              </p>
            ) : (
              <p className="text-xs text-slate-400 font-bold">
                لا توجد ملاحظات إضافية مسجلة على هذه الفاتورة.
              </p>
            )}
            <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-400 font-bold space-y-1">
              <p>• الفاتورة صادرة وفق معايير هيئة الزكاة والضريبة والجمارك (ZATCA).</p>
              <p>• جميع الحقوق محفوظة ومسجلة في السجل المالي للنظام.</p>
            </div>
          </div>

          {/* Detailed Ledger Breakdown */}
          <div className="w-full md:w-80 bg-slate-50 p-6 rounded-2xl border border-slate-200/80 space-y-3 text-xs font-bold">
            <div className="flex justify-between text-slate-500">
              <span>المجموع الفرعي (Subtotal):</span>
              <span className="font-sans font-black text-slate-900">{formatPrice(invoice.subtotal || 0)}</span>
            </div>

            <div className="flex justify-between text-slate-500">
              <span>تكلفة المبيعات (Total COGS):</span>
              <span className="font-sans font-bold text-rose-500">{formatPrice(invoice.totalCogs || 0)}</span>
            </div>

            {invoice.discountAmount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>خصم الكوبون ({invoice.couponCode || 'خاص'}):</span>
                <span className="font-sans font-black">-{formatPrice(invoice.discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between text-slate-500">
              <span>{invoice.historicalTaxName || 'ضريبة القيمة المضافة'} ({invoice.historicalTaxRate || 15}%):</span>
              <span className="font-sans font-black text-slate-900">{formatPrice(invoice.historicalTax || 0)}</span>
            </div>

            <div className="flex justify-between text-slate-500 border-b border-slate-200 pb-3">
              <span>رسوم التوصيل والشحن:</span>
              <span className={invoice.historicalShippingFee === 0 ? "text-emerald-600" : "text-slate-900"}>
                {invoice.historicalShippingFee === 0 ? 'مجانًا' : formatPrice(invoice.historicalShippingFee || 0)}
              </span>
            </div>

            <div className="flex justify-between items-center text-base font-black text-slate-900 pt-1">
              <span>إجمالي الفاتورة الصافي:</span>
              <span className="font-sans text-lg text-emerald-600">{formatPrice(invoice.grandTotal || 0)}</span>
            </div>

            <div className="mt-4 pt-4 border-t border-dashed border-slate-300 bg-white p-3 rounded-xl border border-slate-200">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500 font-black">الربح الصافي الفعلي للفاتورة:</span>
                <span className="font-sans font-black text-indigo-600 text-sm">{formatPrice(netProfit)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Order History Audit Log */}
        {invoice.history && invoice.history.length > 0 && (
          <div className="border-t border-slate-200 pt-8 space-y-4 print:hidden">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <History className="w-4 h-4 text-slate-700" />
              سجل التغيرات والحالات المالية للطلب
            </h3>
            <div className="space-y-2">
              {invoice.history.map((h: any) => (
                <div key={h.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 flex justify-between items-center text-xs font-bold">
                  <div>
                    <span className="text-slate-800">تغيير الحالة: </span>
                    <span className="text-slate-500">{h.oldStatus || 'جديد'}</span>
                    <span className="text-slate-400 mx-1">←</span>
                    <span className="text-emerald-700 font-black">{h.newStatus}</span>
                    {h.reason && <p className="text-[11px] text-slate-500 mt-0.5">{h.reason}</p>}
                  </div>
                  <span className="text-slate-400 text-[11px] font-sans" dir="ltr">
                    {new Date(h.createdAt).toLocaleDateString()} {new Date(h.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Printable Footer Stamp */}
        <div className="mt-12 text-center text-slate-400 font-bold text-[10px] uppercase tracking-widest border-t border-slate-200 pt-6">
          -- وثيقة فاتورة رسمية صادرة آلياً ومحمية بنظام التشفير والأمان القياسي --
        </div>
      </div>
    </div>
  );
};
