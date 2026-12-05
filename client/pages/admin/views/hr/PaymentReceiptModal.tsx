import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Printer, X, CheckCircle2, Building2, User, Calendar, DollarSign, FileText } from 'lucide-react';
import { EmployeeRecord, PaymentRecord } from '@client/services/hrService';
import { formatCurrency } from '@client/utils/priceUtils';

import { Portal } from '@client/components/Portal';

interface PaymentReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: EmployeeRecord;
  payment: PaymentRecord;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  onClose,
  employee,
  payment,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const getMethodLabel = (m: string) => {
    switch (m) {
      case 'BANK_TRANSFER': return 'تحويل بنكي رسمي';
      case 'CHEQUE': return 'شيك مصرفي';
      default: return 'نقداً (خزينة الشركة)';
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        <div key="payment-receipt-modal-backdrop" className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
          <motion.div
            key="payment-receipt-modal-dialog"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
          >
          {/* Header Action Bar */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white print:hidden">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-400" />
              <span className="font-bold text-lg">سند صرف مالي إلكتروني رسمي</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold hover:bg-amber-300 transition-colors text-sm shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                طباعة السند
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Printable Receipt Body */}
          <div ref={receiptRef} className="p-8 space-y-6 text-slate-800 bg-white">
            {/* Company & Voucher Header */}
            <div className="flex items-center justify-between border-b-2 border-slate-200 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-xs">
                  AZAI
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900">شركة AZAI للحلول والأنظمة</h2>
                  <p className="text-xs text-slate-500">إدارة الموارد البشرية والمالية (HR & Payroll)</p>
                </div>
              </div>

              <div className="text-left" dir="ltr">
                <div className="text-xs font-mono uppercase text-slate-400">Payment Voucher</div>
                <div className="text-sm font-bold text-slate-900 font-mono">{payment.referenceNumber || `VCH-${payment.id.slice(-6).toUpperCase()}`}</div>
                <div className="text-xs text-slate-500">{new Date(payment.paymentDate).toLocaleDateString('ar-SA')}</div>
              </div>
            </div>

            {/* Voucher Title */}
            <div className="text-center py-2 bg-amber-50 rounded-xl border border-amber-200/70">
              <span className="text-sm font-bold text-amber-900">
                سند صرف استحقاقات مالية: {payment.monthName}
              </span>
            </div>

            {/* Employee Info Grid */}
            <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <div>
                <span className="text-xs text-slate-500 block">الموظف المستفيد:</span>
                <span className="font-bold text-slate-900 text-base">{employee.fullName}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">رقم الهوية الوطنية:</span>
                <span className="font-mono font-bold text-slate-800">{employee.nationalId}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">المسمى الوظيفي والقسم:</span>
                <span className="font-medium text-slate-800">{employee.jobTitle} - {employee.department}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">طريقة التحويل والصرف:</span>
                <span className="font-medium text-slate-800">{getMethodLabel(payment.paymentMethod)}</span>
              </div>
            </div>

            {/* Financial Ledger Breakdown Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 text-right">بيان الاستحقاق</th>
                    <th className="py-2.5 px-4 text-left">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  <tr>
                    <td className="py-2.5 px-4">الراتب الأساسي المعتمد</td>
                    <td className="py-2.5 px-4 text-left font-mono">{formatCurrency(payment.baseSalary)}</td>
                  </tr>
                  {payment.bonusAmount > 0 && (
                    <tr className="text-emerald-700 bg-emerald-50/40">
                      <td className="py-2.5 px-4">+ مكافآت وحوافز إنجاز</td>
                      <td className="py-2.5 px-4 text-left font-mono">+{formatCurrency(payment.bonusAmount)}</td>
                    </tr>
                  )}
                  {payment.deductionAmount > 0 && (
                    <tr className="text-rose-700 bg-rose-50/40">
                      <td className="py-2.5 px-4">- استقطاعات أو خصومات</td>
                      <td className="py-2.5 px-4 text-left font-mono">-{formatCurrency(payment.deductionAmount)}</td>
                    </tr>
                  )}
                  <tr className="bg-amber-100/60 font-black text-slate-950 text-base">
                    <td className="py-3 px-4">إجمالي ما تم استلامه وصرفه فعلياً</td>
                    <td className="py-3 px-4 text-left font-mono text-emerald-800">{formatCurrency(payment.amountPaid)}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold text-slate-700">
                    <td className="py-2.5 px-4">المبلغ المتبقي عن هذا الشهر</td>
                    <td className="py-2.5 px-4 text-left font-mono">
                      {payment.remainingAmount <= 0 ? (
                        <span className="text-emerald-600">0.00 (مسدد بالكامل)</span>
                      ) : (
                        <span className="text-rose-600">{formatCurrency(payment.remainingAmount)}</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Notes if any */}
            {payment.notes && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 block mb-1">ملاحظات وتوثيق السند:</span>
                {payment.notes}
              </div>
            )}

            {/* Signatures & Stamp */}
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200 text-center text-xs">
              <div className="space-y-8">
                <span className="text-slate-500 font-medium">توقيع الموظف المستلم</span>
                <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
              </div>
              <div className="space-y-8">
                <span className="text-slate-500 font-medium">المدير المالي / المعتمد</span>
                <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
                <span className="text-[10px] text-slate-400 block">{payment.recordedBy || 'مدير النظام'}</span>
              </div>
              <div className="space-y-4">
                <span className="text-slate-500 font-medium">ختم الشركة والاعتماد</span>
                <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-400/80 mx-auto flex items-center justify-center text-[10px] text-amber-700 font-bold">
                  معتمد AZAI
                </div>
              </div>
            </div>
          </div>
        </motion.div>
        </div>
      </AnimatePresence>
    </Portal>
  );
};
