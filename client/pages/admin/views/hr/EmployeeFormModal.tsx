import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, UserPlus, Save, Building2, User, Phone, CreditCard, Calendar, Briefcase, Mail, MapPin } from 'lucide-react';
import { EmployeeRecord, hrService } from '@client/services/hrService';
import { useUi } from '@client/context/UiContext';
import { Portal } from '@client/components/Portal';

interface EmployeeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employeeToEdit?: EmployeeRecord | null;
}

const DEPARTMENTS = [
  'عام',
  'تكنولوجيا المعلومات',
  'التصميم الإبداعي',
  'الإنتاج المرئي والمونتاج',
  'التسويق والإعلام',
  'المبيعات والعملاء',
  'المالية والمحاسبة',
  'خدمة العملاء والدعم الفني',
  'الإدارة التشغيلية'
];

export const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employeeToEdit,
}) => {
  const { toast, showToast = toast } = useUi();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    nationalId: '',
    phone: '',
    contractDate: new Date().toISOString().split('T')[0],
    jobTitle: '',
    department: 'عام',
    monthlySalary: '0',
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED',
    email: '',
    address: '',
    bankName: '',
    bankAccountNumber: '',
    iban: '',
    notes: '',
  });

  useEffect(() => {
    if (employeeToEdit) {
      setFormData({
        fullName: employeeToEdit.fullName || '',
        nationalId: employeeToEdit.nationalId || '',
        phone: employeeToEdit.phone || '',
        contractDate: employeeToEdit.contractDate ? new Date(employeeToEdit.contractDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        jobTitle: employeeToEdit.jobTitle || '',
        department: employeeToEdit.department || 'عام',
        monthlySalary: String(employeeToEdit.monthlySalary || '0'),
        status: employeeToEdit.status || 'ACTIVE',
        email: employeeToEdit.email || '',
        address: employeeToEdit.address || '',
        bankName: employeeToEdit.bankName || '',
        bankAccountNumber: employeeToEdit.bankAccountNumber || '',
        iban: employeeToEdit.iban || '',
        notes: employeeToEdit.notes || '',
      });
    } else {
      setFormData({
        fullName: '',
        nationalId: '',
        phone: '',
        contractDate: new Date().toISOString().split('T')[0],
        jobTitle: '',
        department: 'عام',
        monthlySalary: '0',
        status: 'ACTIVE',
        email: '',
        address: '',
        bankName: '',
        bankAccountNumber: '',
        iban: '',
        notes: '',
      });
    }
  }, [employeeToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.nationalId.trim() || !formData.phone.trim() || !formData.jobTitle.trim()) {
      showToast('يرجى تعبئة كافة الحقول الإلزامية المطلوبة', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        monthlySalary: parseFloat(formData.monthlySalary) || 0,
      };

      if (employeeToEdit) {
        await hrService.updateEmployee(employeeToEdit.id, payload);
        showToast('تم تحديث بيانات الموظف بنجاح', 'success');
      } else {
        await hrService.createEmployee(payload);
        showToast('تمت إضافة الموظف الجديد بنجاح إلى سجلات الشركة', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'حدث خطأ أثناء حفظ بيانات الموظف', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        <div
          key={`employee-form-modal-overlay-${employeeToEdit?.id || 'new'}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
        >
          <motion.div
            key={`employee-form-modal-card-${employeeToEdit?.id || 'new'}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
          >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-400 rounded-xl text-slate-950 font-bold">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-lg text-white">
                  {employeeToEdit ? 'تعديل وتحديث ملف الموظف' : 'تسجيل وتعيين موظف جديد'}
                </h3>
                <p className="text-xs text-slate-400">
                  {employeeToEdit ? employeeToEdit.fullName : 'سجل بيانات العقد والوظيفة والمستحقات المالية'}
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
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Section 1: Basic & Identification Details */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1.5 rounded-lg mb-3 flex items-center gap-2">
                <User className="w-3.5 h-3.5" />
                البيانات الشخصية والتعاقدية الأساسية
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الاسم الكامل للموظف <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="مثال: م. محمد عبد الرحمن الزهراني"
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رقم الهوية الوطنية / الإقامة <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nationalId}
                    onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                    placeholder="مثال: 1098234561"
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رقم الجوال للتواصل <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+966501234567"
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono text-left"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    تاريخ توقيع العقد والبدء <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.contractDate}
                    onChange={(e) => setFormData({ ...formData, contractDate: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Job Role & Financial Salary */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1.5 rounded-lg mb-3 flex items-center gap-2">
                <Briefcase className="w-3.5 h-3.5" />
                المسمى الوظيفي والمستحقات المالية الشهرية
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    المهمة / المسمى الوظيفي <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    placeholder="مثال: كبير مهندسي البرمجيات"
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    القسم / الدائرة
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium bg-white"
                  >
                    {DEPARTMENTS.map((dept, idx) => (
                      <option key={`dept-opt-${idx}-${dept}`} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    المستحقات الشهرية (الراتب الأساسي) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={formData.monthlySalary}
                      onChange={(e) => setFormData({ ...formData, monthlySalary: e.target.value })}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono font-bold text-emerald-700"
                    />
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">ر.س</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Status & Bank Details */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1.5 rounded-lg mb-3 flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5" />
                حالة العمل والبيانات المصرفية
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">حالة العمل الحالية</label>
                  <select
                    value={formData.status}
                    onChange={(e: any) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium bg-white"
                  >
                    <option value="ACTIVE">على رأس عمله (نشط)</option>
                    <option value="ON_LEAVE">في إجازة رسمية</option>
                    <option value="SUSPENDED">موقوف مؤقتاً</option>
                    <option value="TERMINATED">منتهي العقد / مستقيل</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم البنك المعتمد</label>
                  <input
                    type="text"
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    placeholder="مثال: مصرف الراجحي"
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الآيبان البنكي (IBAN)</label>
                  <input
                    type="text"
                    value={formData.iban}
                    onChange={(e) => setFormData({ ...formData, iban: e.target.value })}
                    placeholder="SA..."
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono text-left"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            {/* Additional Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات إدارية وتفاصيل إضافية</label>
              <textarea
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="أي ملاحظات حول مهام الموظف أو الشروط التعاقدية الخاصة..."
                className="w-full text-sm p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors text-sm cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-all shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer text-sm"
              >
                <Save className="w-4 h-4" />
                {isSubmitting ? 'جاري الحفظ...' : employeeToEdit ? 'تحديث بيانات الموظف' : 'حفظ وتسجيل الموظف'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  </Portal>
  );
};
