import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUi } from '@client/context/UiContext';
import { ArrowRight, Image as ImageIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { fetchApi } from '@client/services/api';

export const PortfolioFormPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const isEdit = Boolean(id);
    const navigate = useNavigate();
    const { toast, confirm } = useUi();
    const [isUploading, setIsUploading] = useState(false);
    
    const [formData, setFormData] = useState({
        title: '',
        status: 'PUBLISHED',
        category: '',
        clientName: '',
        completionDate: '',
        projectDuration: '',
        displayOrder: 0,
        description: '',
        image: 'https://images.unsplash.com/photo-1541888086425-d81bb19240f5?w=500&q=80',
        images: '[]'
    });

    useEffect(() => {
        if (isEdit && id) {
            fetchApi(`/admin/portfolio/${id}`)
                .then(data => {
                    setFormData({
                        ...data,
                        images: data.images || '[]'
                    });
                })
                .catch(() => {
                    toast('فشل في جلب بيانات المشروع', 'error');
                    navigate('/admin/portfolio');
                });
        }
    }, [isEdit, id]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        setIsUploading(true);
        const formInputData = new FormData(form);
        
        const dataToSave = new FormData();
        dataToSave.append('title', formInputData.get('title') as string || '');
        dataToSave.append('description', formInputData.get('description') as string || '');
        dataToSave.append('status', formInputData.get('status') as string || 'PUBLISHED');
        dataToSave.append('category', formInputData.get('category') as string || '');
        dataToSave.append('clientName', formInputData.get('clientName') as string || '');
        dataToSave.append('completionDate', formInputData.get('completionDate') as string || '');
        dataToSave.append('projectDuration', formInputData.get('projectDuration') as string || '');
        dataToSave.append('displayOrder', formInputData.get('displayOrder') as string || '0');
        
        // Pass existing images so backend can merge or replace them
        dataToSave.append('image', formData.image || '');
        dataToSave.append('images', formData.images || '[]');

        const file = formInputData.get('imageFile') as File;
        if (file && file.size > 0) {
           dataToSave.append('imageFile', file);
        }

        const extraFiles = formInputData.getAll('extraImagesFile') as File[];
        const validExtraFiles = extraFiles.filter(f => f && f.size > 0);
        for (const f of validExtraFiles) {
           dataToSave.append('extraImagesFile', f);
        }

        const url = isEdit ? `/admin/portfolio/${id}` : '/admin/portfolio';
        const method = isEdit ? 'PUT' : 'POST';

        try {
            await fetchApi(url, {
                method,
                body: dataToSave
            });
            toast(isEdit ? 'تم تحديث المشروع بنجاح' : 'تم إضافة المشروع بنجاح', 'success');
            navigate('/admin/portfolio');
        } catch(e: any) {
            toast(e?.message || 'خطأ في حفظ البيانات', 'error');
        } finally {
            setIsUploading(false);
        }
    };

    const handleClearExtraImages = async () => {
        if (await confirm('هل تريد تفريغ المعرض المتعدد؟ (لا يمكنك التراجع)')) {
            setFormData(prev => ({ ...prev, images: '[]' }));
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto pb-20" dir="rtl">
            {/* Elegant Header Card matching PortfolioTab */}
            <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div className="absolute top-0 right-1/4 w-[250px] h-[250px] bg-emerald-500/5 rounded-full blur-[70px] pointer-events-none" />
                <div className="absolute bottom-0 left-12 w-[150px] h-[150px] bg-indigo-500/5 rounded-full blur-[50px] pointer-events-none" />
                
                <div className="text-right relative z-10">
                    <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">{isEdit ? 'تعديل بيانات المشروع' : 'إضافة مشروع جديد للمعرض'}</h2>
                    <p className="text-slate-400 text-xs font-bold mt-1.5">تعبئة مواصفات وتفاصيل العمل وصوره لعرضه باحترافية على المتجر الرئيسي</p>
                </div>
                
                <button 
                    onClick={() => navigate('/admin/portfolio')} 
                    className="relative z-10 flex items-center justify-center gap-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm shrink-0"
                >
                    العودة للمعرض
                    <ArrowRight className="w-4 h-4 mr-0.5" />
                </button>
            </div>

            <div className="bg-white rounded-[2rem] border border-slate-200/50 shadow-[0_12px_45px_rgba(0,0,0,0.015)] p-6 md:p-8 relative overflow-hidden">
                <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-2 text-right">اسم العمل / المشروع <span className="text-rose-500">*</span></label>
                        <input 
                            name="title" 
                            defaultValue={formData.title} 
                            required 
                            placeholder="مثال: فيلا سكنية بتصميم كلاسيكي حديث" 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right h-11" 
                        />
                    </div>
                
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">حالة النشر على الموقع الرئيسي</label>
                            <select 
                                name="status" 
                                key={formData.status} 
                                defaultValue={formData.status} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 cursor-pointer text-right h-11"
                            >
                                <option value="PUBLISHED">منشور ومتاح للعامة (Published)</option>
                                <option value="DRAFT">مسودة قيد المراجعة (Draft)</option>
                                <option value="ARCHIVED">مؤرشف / مخفي مؤقتاً (Archived)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">تصنيف المشروع</label>
                            <input 
                                name="category" 
                                placeholder="مثال: سكني، تجاري، بنية تحتية" 
                                defaultValue={formData.category} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right h-11" 
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">اسم العميل (اختياري)</label>
                            <input 
                                name="clientName" 
                                placeholder="مثال: شركة التطوير العقاري الوطنية" 
                                defaultValue={formData.clientName} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right h-11" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">تاريخ الإنجاز (اختياري)</label>
                            <input 
                                name="completionDate" 
                                type="date" 
                                defaultValue={formData.completionDate} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 text-right h-11" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">مدة المشروع (اختياري)</label>
                            <input 
                                name="projectDuration" 
                                placeholder="مثال: 6 أشهر، سنة واحدة" 
                                defaultValue={formData.projectDuration} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right h-11" 
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-2 text-right">ترتيب العرض بالأولوية (الرقم الأكبر يظهر أولاً)</label>
                        <input 
                            name="displayOrder" 
                            type="number" 
                            defaultValue={formData.displayOrder} 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 text-right h-11" 
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-2 text-right">وصف المشروع ومواصفاته التفصيلية <span className="text-rose-500">*</span></label>
                        <textarea 
                            name="description" 
                            defaultValue={formData.description} 
                            required 
                            rows={5} 
                            placeholder="اكتب وصفاً شاملاً للأعمال المنفذة والتقنيات والمواد المستخدمة والمميزات الإنشائية للمشروع..." 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right resize-y min-h-[120px]" 
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-6 p-6 border border-slate-200 rounded-2xl bg-slate-50/40">
                        <div>
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">
                                الصورة الأساسية (صورة الغلاف) {isEdit && <span className="text-emerald-600 font-bold">(اتركها فارغة للاحتفاظ بصورة الغلاف الحالية)</span>}
                            </label>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-white border border-slate-200 rounded-xl p-3">
                                <input 
                                    type="file" 
                                    name="imageFile" 
                                    accept="image/*" 
                                    className="flex-1 text-xs font-bold text-slate-500 file:bg-slate-900 file:text-white file:border-0 file:py-2 file:px-4 file:rounded-lg file:text-[10px] file:font-black file:cursor-pointer hover:file:bg-emerald-700 transition-all file:ml-4 text-right" 
                                    dir="rtl"
                                />
                            </div>
                            {isEdit && formData.image && (
                                <div className="mt-4 flex justify-end items-center gap-3">
                                    <span className="text-[10px] font-bold text-slate-400">صورة غلاف المشروع الحالية:</span>
                                    <img src={formData.image} alt="Preview" className="h-16 w-16 object-cover rounded-xl border border-slate-200 shadow-sm" />
                                </div>
                            )}
                        </div>

                        <div className="border-t border-slate-200 pt-6">
                            <label className="block text-xs font-black text-slate-700 mb-2 text-right">ألبوم المعرض المتعدد (تحميل عدة صور إضافية للمشروع)</label>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-white border border-slate-200 rounded-xl p-3">
                                <input 
                                    type="file" 
                                    name="extraImagesFile" 
                                    multiple 
                                    accept="image/*" 
                                    className="flex-1 text-xs font-bold text-slate-500 file:bg-slate-900 file:text-white file:border-0 file:py-2 file:px-4 file:rounded-lg file:text-[10px] file:font-black file:cursor-pointer hover:file:bg-emerald-700 transition-all file:ml-4 text-right" 
                                    dir="rtl"
                                />
                            </div>
                            {JSON.parse(formData.images || '[]').length > 0 && (
                                <div className="mt-4 flex flex-col items-end bg-white p-4 rounded-xl border border-slate-200">
                                    <div className="flex gap-2 mb-3 max-w-full overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-200">
                                        {JSON.parse(formData.images || '[]').map((imgUrl: string, idx: number) => (
                                            <img key={idx} src={imgUrl} className="h-14 w-14 min-w-[3.5rem] object-cover rounded-lg border border-slate-200 shadow-sm" />
                                        ))}
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={handleClearExtraImages} 
                                        className="text-red-500 hover:text-red-700 text-[10.5px] font-black transition-colors flex items-center gap-1.5 cursor-pointer bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg"
                                    >
                                        تفريغ الصور الإضافية الحالية ({JSON.parse(formData.images || '[]').length} صورة)
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-100">
                        <button 
                            type="submit" 
                            disabled={isUploading} 
                            className="w-full bg-emerald-700 hover:bg-slate-900 text-white font-black py-4 px-6 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 text-xs"
                        >
                            {isUploading ? 'جاري رفع الصور وحفظ بيانات المشروع...' : (isEdit ? 'حفظ تعديلات هذا المشروع الفنية' : 'إضافة وتدشين العمل بالمعرض')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
