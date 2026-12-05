import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, DollarSign, Calendar, CreditCard, Save, AlertCircle, FileText } from 'lucide-react';
import { EmployeeRecord, PaymentRecord, hrService } from '@client/services/hrService';
import { formatCurrency } from '@client/utils/priceUtils';
import { useUi } from '@client/context/UiContext';
import { Portal } from '@client/components/Portal';

interface PaymentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee: EmployeeRecord;
  paymentToEdit?: PaymentRecord | null;
}

const ARABIC_MONTHS = [
  { num: 1, name: 'يناير' },
  { num: 2, name: 'فبراير' },
  { num: 3, name: 'مارس' },
  { num: 4, name: 'أبريل' },
  { num: 5, name: 'مايو' },
  { num: 6, name: 'يونيو' },
  { num: 7, name: 'يوليو' },
  { num: 8, name: 'أغسطس' },
  { num: 9, name: 'سبتمبر' },
  { num: 10, name: 'أكتوبر' },
  { num: 11, name: 'نوفمبر' },
  { num: 12, name: 'ديسمبر' },
];

export const PaymentFormModal: React.FC<PaymentFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employee,
  paymentToEdit,
}) => {
  const { toast, showToast = toast } = useUi();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [formData, setFormData] = useState({
    month: currentMonth,
    year: currentYear,
    monthName: `راتب شهر ${ARABIC_MONTHS[currentMonth - 1].name} ${currentYear}`,
    baseSalary: String(employee.monthlySalary || 0),
    amountPaid: String(employee.monthlySalary || 0),
    bonusAmount: '0',
    deductionAmount: '0',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: 'BANK_TRANSFER' as 'CASH' | 'BANK_TRANSFER' | 'CHEQUE',
    referenceNumber: '',
    status: 'PAID' as 'PAID' | 'PARTIAL' | 'PENDING',
    notes: '',
  });

  useEffect(() => {
    if (paymentToEdit) {
      setFormData({
        month: paymentToEdit.month,
        year: paymentToEdit.year,
        monthName: paymentToEdit.monthName,
        baseSalary: String(paymentToEdit.baseSalary),
        amountPaid: String(paymentToEdit.amountPaid),
        bonusAmount: String(paymentToEdit.bonusAmount || 0),
        deductionAmount: String(paymentToEdit.deductionAmount || 0),
        paymentDate: paymentToEdit.paymentDate ? new Date(paymentToEdit.paymentDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        paymentMethod: paymentToEdit.paymentMethod || 'BANK_TRANSFER',
        referenceNumber: paymentToEdit.referenceNumber || '',
        status: paymentToEdit.status || 'PAID',
        notes: paymentToEdit.notes || '',
      });
    } else {
      const defaultMonthName = `راتب شهر ${ARABIC_MONTHS[currentMonth - 1].name} ${currentYear}`;
      setFormData({
        month: currentMonth,
        year: currentYear,
        monthName: defaultMonthName,
        baseSalary: String(employee.monthlySalary || 0),
        amountPaid: String(employee.monthlySalary || 0),
        bonusAmount: '0',
        deductionAmount: '0',
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: `TRX-${Date.now().toString().slice(-6)}`,
        status: 'PAID',
        notes: '',
      });
    }
  }, [paymentToEdit, employee, isOpen, currentMonth, currentYear]);

  if (!isOpen) return null;

  // Real-time calculation of remaining balance
  const baseNum = parseFloat(formData.baseSalary) || 0;
  const paidNum = parseFloat(formData.amountPaid) || 0;
  const bonusNum = parseFloat(formData.bonusAmount) || 0;
  const dedNum = parseFloat(formData.deductionAmount) || 0;
  const netDue = baseNum + bonusNum - dedNum;
  const remainingNum = Math.max(0, netDue - paidNum);

  const handleMonthChange = (selectedMonth: number) => {
    const monthObj = ARABIC_MONTHS.find(m => m.num === selectedMonth);
    const mName = monthObj ? `راتب شهر ${monthObj.name} ${formData.year}` : `راتب شهر ${selectedMonth}`;
    setFormData({
      ...formData,
      month: selectedMonth,
      monthName: mName,
    });
  };

  const handleYearChange = (selectedYear: number) => {
    const monthObj = ARABIC_MONTHS.find(m => m.num === formData.month);
    const mName = monthObj ? `راتب شهر ${monthObj.name} ${selectedYear}` : `راتب شهر ${formData.month}`;
    setFormData({
      ...formData,
      year: selectedYear,
      monthName: mName,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paidNum < 0) {
      showToast('المبلغ المدفوع غير صالح', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        baseSalary: baseNum,
        amountPaid: paidNum,
        bonusAmount: bonusNum,
        deductionAmount: dedNum,
        status: (remainingNum <= 0 ? 'PAID' : 'PARTIAL') as 'PAID' | 'PARTIAL',
      };

      if (paymentToEdit) {
        await hrService.updatePayment(paymentToEdit.id, payload);
        showToast('تم تحديث الدفعة المالية بنجاح', 'success');
      } else {
        await hrService.createPayment(employee.id, payload);
        showToast('تم تسجيل الدفعة المالية بنجاح في السجل المالي للموظف', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'حدث خطأ أثناء حفظ الدفعة', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Portal>
      <AnimatePresence>
        <div
          key={`payment-form-modal-overlay-${employee.id}-${paymentToEdit?.id || 'new'}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
        >
          <motion.div
            key={`payment-form-modal-card-${employee.id}-${paymentToEdit?.id || 'new'}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
          >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-500 rounded-xl text-white font-bold">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-lg text-white">
                  {paymentToEdit ? 'تعديل دفعة مالية' : 'تسجيل وصرف دفعة راتب جديدة'}
                </h3>
                <p className="text-xs text-slate-400">
                  الموظف: {employee.fullName} ({employee.jobTitle})
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Month & Year Selection */}
            <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200/60">
              <span className="text-xs font-bold text-amber-900 block mb-2">الشهر المستحق عنه الدفعة:</span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الشهر</label>
                  <select
                    value={formData.month}
                    onChange={(e) => handleMonthChange(parseInt(e.target.value, 10))}
                    className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 font-bold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                  >
                    {ARABIC_MONTHS.map((m) => (
                      <option key={`month-opt-${m.num}`} value={m.num} className="text-slate-900 bg-white" style={{ color: '#0f172a', backgroundColor: '#ffffff' }}>
                        {m.num} - {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">السنة</label>
                  <input
                    type="number"
                    value={formData.year}
                    onChange={(e) => handleYearChange(parseInt(e.target.value, 10))}
                    className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 font-bold font-mono bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                  />
                </div>
              </div>
              <div className="mt-2 text-xs font-medium text-amber-900">
                المسمى بالسند: <span className="font-bold">{formData.monthName}</span>
              </div>
            </div>

            {/* Financial Ledger inputs */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الراتب الأساسي المعتمد</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.baseSalary}
                    onChange={(e) => setFormData({ ...formData, baseSalary: e.target.value })}
                    className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                    style={{ color: '#0f172a' }}
                  />
                  <span className="absolute left-3 top-2 text-xs text-slate-500 font-bold">شيكل</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ما تم استلامه (المبلغ المدفوع) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.amountPaid}
                    onChange={(e) => setFormData({ ...formData, amountPaid: e.target.value })}
                    className="w-full text-sm px-3 py-2 rounded-xl border border-emerald-400 text-emerald-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-emerald-50/20"
                    style={{ color: '#064e3b' }}
                  />
                  <span className="absolute left-3 top-2 text-xs text-emerald-700 font-bold">شيكل</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">مكافآت أو حوافز إضافية</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.bonusAmount}
                    onChange={(e) => setFormData({ ...formData, bonusAmount: e.target.value })}
                    className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                    style={{ color: '#0f172a' }}
                  />
                  <span className="absolute left-3 top-2 text-xs text-slate-500 font-bold">شيكل</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">استقطاعات أو خصومات</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.deductionAmount}
                    onChange={(e) => setFormData({ ...formData, deductionAmount: e.target.value })}
                    className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-none focus:ring-2 focus:ring-amber-400 text-rose-800 bg-white"
                    style={{ color: '#9f1239' }}
                  />
                  <span className="absolute left-3 top-2 text-xs text-slate-500 font-bold">شيكل</span>
                </div>
              </div>
            </div>

            {/* Real-time Calculation Summary Card */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block">صافي الاستحقاق المطلوب:</span>
                <span className="font-mono font-bold text-slate-900 text-base">{formatCurrency(netDue)}</span>
              </div>
              <div className="text-left" dir="ltr">
                <span className="text-xs text-slate-500 block">المبلغ المتبقي:</span>
                <span className={`font-mono font-bold text-base ${remainingNum <= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {remainingNum <= 0 ? '0 شيكل (مسدد بالكامل)' : formatCurrency(remainingNum)}
                </span>
              </div>
            </div>

            {/* Date, Payment Method & Reference */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ استلام الدفعة</label>
                <input
                  type="date"
                  required
                  value={formData.paymentDate}
                  onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">طريقة الدفع</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e: any) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-medium bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="BANK_TRANSFER">تحويل بنكي</option>
                  <option value="CASH">نقداً</option>
                  <option value="CHEQUE">شيك مصرفي</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم السند / المرجع</label>
                <input
                  type="text"
                  value={formData.referenceNumber}
                  onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                  placeholder="TRX-123456"
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-mono text-left focus:outline-none focus:ring-2 focus:ring-amber-400"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات وبيان الدفعة</label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="مثال: تحويل الراتب مع بدل الانتداب..."
                className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-md hover:shadow-lg disabled:opacity-50 text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {isSubmitting ? 'جاري الحفظ...' : paymentToEdit ? 'تحديث السند' : 'توثيق وصرف الدفعة'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  </Portal>
  );
};
