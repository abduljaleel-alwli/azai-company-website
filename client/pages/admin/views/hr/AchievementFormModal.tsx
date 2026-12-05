import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Award, Star, Save, Calendar, CheckCircle, Clock } from 'lucide-react';
import { EmployeeRecord, AchievementRecord, hrService } from '@client/services/hrService';
import { useUi } from '@client/context/UiContext';
import { Portal } from '@client/components/Portal';

interface AchievementFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee: EmployeeRecord;
  achievementToEdit?: AchievementRecord | null;
}

export const AchievementFormModal: React.FC<AchievementFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employee,
  achievementToEdit,
}) => {
  const { toast, showToast = toast } = useUi();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    dateString: new Date().toISOString().split('T')[0],
    title: '',
    description: '',
    efficiency: 'EXCELLENT' as 'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'ACCEPTABLE' | 'NEEDS_IMPROVEMENT',
    rating: 5,
    status: 'COMPLETED' as 'COMPLETED' | 'IN_PROGRESS' | 'REVIEWED',
    managerNotes: '',
  });

  useEffect(() => {
    if (achievementToEdit) {
      setFormData({
        dateString: achievementToEdit.dateString || new Date().toISOString().split('T')[0],
        title: achievementToEdit.title || '',
        description: achievementToEdit.description || '',
        efficiency: achievementToEdit.efficiency || 'EXCELLENT',
        rating: achievementToEdit.rating || 5,
        status: achievementToEdit.status || 'COMPLETED',
        managerNotes: achievementToEdit.managerNotes || '',
      });
    } else {
      setFormData({
        dateString: new Date().toISOString().split('T')[0],
        title: '',
        description: '',
        efficiency: 'EXCELLENT',
        rating: 5,
        status: 'COMPLETED',
        managerNotes: '',
      });
    }
  }, [achievementToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description.trim()) {
      showToast('يرجى كتابة تفاصيل ووصف المهام المنجزة', 'error');
      return;
    }

    const derivedTitle = formData.title.trim() || formData.description.trim().split('\n')[0].slice(0, 80) || 'مهمة يومية منجزة';
    const payload = {
      ...formData,
      title: derivedTitle,
    };

    try {
      setIsSubmitting(true);
      if (achievementToEdit) {
        await hrService.updateAchievement(achievementToEdit.id, payload);
        showToast('تم تحديث سجل الإنجاز اليومي بنجاح', 'success');
      } else {
        await hrService.createAchievement(employee.id, payload);
        showToast('تم توثيق سجل الإنجاز اليومي بنجاح', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'حدث خطأ أثناء حفظ الإنجاز', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        <div
          key={`achievement-form-modal-overlay-${employee.id}-${achievementToEdit?.id || 'new'}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
        >
          <motion.div
            key={`achievement-form-modal-card-${employee.id}-${achievementToEdit?.id || 'new'}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
          >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-400 rounded-xl text-slate-950 font-bold">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-lg text-white">
                  {achievementToEdit ? 'تعديل سجل الإنجاز اليومي' : 'توثيق إنجاز وعمل يومي جديد'}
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
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ يوم الإنجاز</label>
                <input
                  type="date"
                  required
                  value={formData.dateString}
                  onChange={(e) => setFormData({ ...formData, dateString: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">مستوى الكفاءة</label>
                <select
                  value={formData.efficiency}
                  onChange={(e: any) => setFormData({ ...formData, efficiency: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="EXCELLENT">ممتاز (إنتاجية استثنائية)</option>
                  <option value="VERY_GOOD">جيد جداً (فوق المستهدف)</option>
                  <option value="GOOD">جيد (حسب المطلوب)</option>
                  <option value="ACCEPTABLE">مقبول</option>
                  <option value="NEEDS_IMPROVEMENT">يحتاج متابعة وتطوير</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                تفاصيل ووصف المهام المنجزة <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={5}
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="اكتب بالتفصيل ما تم إنجازه خلال اليوم، والنتائج المحققة، والمهام التي تم الانتهاء منها..."
                className="w-full text-sm p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none font-sans text-slate-900 bg-white placeholder-slate-400"
                style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
              />
            </div>

            {/* Rating Stars & Status */}
            <div className="grid grid-cols-2 gap-3 items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تقييم الأداء (1 - 5 نجوم)</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={`achievement-star-${star}`}
                      onClick={() => setFormData({ ...formData, rating: star })}
                      className="p-1 text-amber-400 hover:scale-125 transition-transform cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${star <= formData.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-700 mr-2">{formData.rating}/5</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">حالة المهمة</label>
                <select
                  value={formData.status}
                  onChange={(e: any) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full text-sm px-3 py-1.5 rounded-lg border border-slate-300 font-medium bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="COMPLETED">مكتمل بالكامل</option>
                  <option value="IN_PROGRESS">قيد الاستكمال</option>
                  <option value="REVIEWED">تمت المراجعة والاعتماد</option>
                </select>
              </div>
            </div>

            {/* Manager Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات وتقييم مدير النظام</label>
              <input
                type="text"
                value={formData.managerNotes}
                onChange={(e) => setFormData({ ...formData, managerNotes: e.target.value })}
                placeholder="توجيهات أو إشادة الإدارة بجودة العمل..."
                className="w-full text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {/* Actions */}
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
                className="flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-all shadow-md hover:shadow-lg disabled:opacity-50 text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {isSubmitting ? 'جاري الحفظ...' : achievementToEdit ? 'تحديث الإنجاز' : 'حفظ الإنجاز اليومي'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  </Portal>
  );
};
