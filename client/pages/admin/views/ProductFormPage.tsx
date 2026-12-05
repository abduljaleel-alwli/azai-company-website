import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useStore } from '@client/context/StoreContext';
import { adminService } from '@client/services/adminService';
import { storeService } from '@client/services/storeService';
import { useUi } from '@client/context/UiContext';
import { ArrowRight, Save, Image as ImageIcon, Trash2, CheckCircle2, FolderGit2 } from 'lucide-react';
import { preventNonNumericInput, preventNonNumericDecimalInput, preventNonNumericDecimalPaste } from '@client/lib/utils';
import { motion } from 'motion/react';
import { MediaPickerModal } from '@client/components/media/MediaPickerModal';

export const ProductFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useUi();
  const { categories: storeCategories = [] } = useStore();

  const isEditing = Boolean(id);

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [localCategories, setLocalCategories] = useState<any[]>([]);
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    categoryId: '',
    sku: '',
    stock: '0',
    cost: '0',
    price: '',
    image: '',
    isFeatured: false,
    isOffer: false,
    isFeaturedOffer: false,
    offerPrice: '',
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});

  // Combine store context categories with fetched categories fallback
  const categories = storeCategories.length > 0 ? storeCategories : localCategories;

  useEffect(() => {
    // Fetch categories fallback if storeContext categories is empty
    if (storeCategories.length === 0) {
      storeService.getCategories()
        .then(res => {
          if (Array.isArray(res)) setLocalCategories(res);
        })
        .catch(() => {});
    }
  }, [storeCategories]);

  useEffect(() => {
    if (isEditing && id) {
      loadProduct(id);
    }
  }, [id]);

  const loadProduct = async (productId: string) => {
    try {
      const p = await adminService.getProduct(productId);
      setFormData({
        name: p.name || '',
        description: p.description || '',
        categoryId: p.categoryId || '',
        sku: p.sku || '',
        stock: p.stock?.toString() || '0',
        cost: p.cost?.toString() || '0',
        price: p.price?.toString() || '0',
        image: p.image || '',
        isFeatured: p.isFeatured || false,
        isOffer: p.isOffer || false,
        isFeaturedOffer: p.isFeaturedOffer || false,
        offerPrice: p.offerPrice ? p.offerPrice.toString() : '',
      });
    } catch (e) {
      toast('فشل جلب تفاصيل المنتج', 'error');
      navigate('/admin/products');
    } finally {
      setLoading(false);
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, boolean> = {};

    if (!formData.name.trim()) {
      errors.name = true;
      toast("يرجى إدخال اسم المنتج", 'error');
    }

    if (!formData.categoryId) {
      errors.categoryId = true;
      toast("يرجى اختيار قسم المنتج من القائمة", 'error');
    }

    if (formData.price === '' || isNaN(parseFloat(formData.price)) || parseFloat(formData.price) < 0) {
      errors.price = true;
      toast("يرجى إدخال سعر جمهور مالي صحيح (صفر أو أكثر)", 'error');
    }

    if (!formData.image || !formData.image.trim()) {
      errors.image = true;
      toast("يرجى اختيار صورة للمنتج من مستودع الأصول", 'error');
    }

    if (formData.stock !== '' && (isNaN(parseInt(formData.stock)) || parseInt(formData.stock) < 0)) {
      errors.stock = true;
      toast("كمية المخزون يجب أن تكون رقماً صحيحاً لا يقل عن صفر", 'error');
    }

    if (formData.cost !== '' && (isNaN(parseFloat(formData.cost)) || parseFloat(formData.cost) < 0)) {
      errors.cost = true;
      toast("تكلفة الشراء يجب أن تكون رقماً لا يقل عن صفر", 'error');
    }

    if (formData.isOffer) {
      const offerP = parseFloat(formData.offerPrice);
      const origP = parseFloat(formData.price);
      if (!formData.offerPrice || isNaN(offerP) || offerP <= 0) {
        errors.offerPrice = true;
        toast("يرجى إدخال سعر خصم صحيح أكبر من الصفر عند تفعيل العرض", 'error');
      } else if (!isNaN(origP) && offerP >= origP) {
        errors.offerPrice = true;
        toast("سعر العرض يجب أن يكون أقل من السعر الأصلي للمنتج", 'error');
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    const price = parseFloat(formData.price) || 0;
    const offerPriceVal = formData.isOffer && formData.offerPrice !== '' ? parseFloat(formData.offerPrice) : null;

    const payload = {
      name: formData.name.trim(),
      description: formData.description.trim() || (`وصف ${formData.name.trim()}`),
      categoryId: formData.categoryId,
      sku: formData.sku.trim() || null,
      stock: parseInt(formData.stock) || 0,
      cost: parseFloat(formData.cost) || 0,
      price: price,
      image: formData.image.trim(),
      isFeatured: formData.isFeatured,
      isOffer: formData.isOffer,
      isFeaturedOffer: formData.isOffer ? formData.isFeaturedOffer : false,
      offerPrice: offerPriceVal,
    };

    try {
      if (isEditing && id) {
        await adminService.updateProduct(id, payload);
        toast("تم تحديث بيانات المنتج بنجاح", "success");
      } else {
        await adminService.addProduct(payload);
        toast("تمت إضافة المنتج الجديد بنجاح", "success");
      }
      navigate('/admin/products');
    } catch(err: any) {
      toast(err.message || "حدث خطأ أثناء حفظ المنتج", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="text-center p-12 text-slate-500 font-bold">جاري تحميل بيانات المنتج...</div>;
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pb-10">
       <div className="flex justify-between items-center bg-white p-6 rounded-3xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-100">
         <div className="flex items-center gap-4">
           <Link to="/admin/products" className="w-10 h-10 flex items-center justify-center bg-gray-50 text-slate-500 rounded-xl hover:bg-gray-100 hover:text-slate-900 transition-colors">
              <ArrowRight className="w-5 h-5" />
           </Link>
           <div>
             <h2 className="text-2xl font-black text-[#111a2c]">{isEditing ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h2>
             <p className="text-slate-500 text-sm font-bold mt-1">
               {isEditing ? 'تحديث تفاصيل المنتج الحالي وإعدادات التسعير المقسم' : 'إنشاء منتج جديد وحفظه في الكتالوج'}
             </p>
           </div>
         </div>
       </div>

       <form onSubmit={handleSubmit} className="space-y-6" dir="rtl">
         {/* القسم الأساسي */}
         <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
           <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
             <span className="w-2 h-6 bg-brand-accent rounded-full inline-block"></span>
             المعلومات الأساسية
           </h3>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-black text-slate-700 mb-3 ml-2">اسم المنتج <span className="text-red-500">*</span></label>
               <input
                 required
                 value={formData.name}
                 onChange={e => {
                   setFormData({...formData, name: e.target.value});
                   if (fieldErrors.name) setFieldErrors({...fieldErrors, name: false});
                 }}
                 className={`w-full bg-gray-50 border ${fieldErrors.name ? 'border-red-500 bg-red-50/20' : 'border-gray-100'} rounded-2xl px-5 py-4 outline-none focus:border-[#1b4332] focus:bg-white transition-all font-bold text-slate-900 placeholder-gray-400`}
                 placeholder="مثال: قالب سيليكون لصب الشموع"
               />
               {fieldErrors.name && <p className="text-red-500 text-xs font-bold mt-1">اسم المنتج حقل إجباري</p>}
             </div>

             <div>
               <label className="block text-sm font-black text-slate-700 mb-3 ml-2">القسم <span className="text-red-500">*</span></label>
               <select
                 required
                 value={formData.categoryId}
                 onChange={e => {
                   setFormData({...formData, categoryId: e.target.value});
                   if (fieldErrors.categoryId) setFieldErrors({...fieldErrors, categoryId: false});
                 }}
                 className={`w-full bg-gray-50 border ${fieldErrors.categoryId ? 'border-red-500 bg-red-50/20' : 'border-gray-100'} rounded-2xl px-5 py-4 outline-none focus:border-[#1b4332] focus:bg-white transition-all font-bold text-slate-900`}
               >
                 <option value="">-- اختر القسم --</option>
                 {categories.filter(c => !c.parentId).sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0)).map(parent => (
                   <optgroup key={parent.id} label={parent.name}>
                     <option value={parent.id}>{parent.name} (أساسي)</option>
                     {categories.filter(c => c.parentId === parent.id).sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0)).map(child => (
                       <option key={child.id} value={child.id}>- {child.name}</option>
                     ))}
                   </optgroup>
                 ))}
                 {/* Fallback for flat categories without parent grouping */}
                 {categories.filter(c => c.parentId && !categories.some(p => p.id === c.parentId)).map(orphan => (
                   <option key={orphan.id} value={orphan.id}>{orphan.name}</option>
                 ))}
               </select>
               {fieldErrors.categoryId && <p className="text-red-500 text-xs font-bold mt-1">يرجى اختيار قسم صالح للمنتج</p>}
             </div>

             <div>
               <label className="block text-sm font-black text-slate-700 mb-3 ml-2">تفعيل كمنتج مميز بالصفحة الرئيسية</label>
               <label className="relative inline-flex items-center cursor-pointer mt-2">
                  <input type="checkbox" className="sr-only peer" checked={formData.isFeatured} onChange={(e) => setFormData({...formData, isFeatured: e.target.checked})} />
                  <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-500"></div>
                  <span className="mr-3 text-sm font-bold text-slate-700">{formData.isFeatured ? 'نعم (مميز)' : 'لا'}</span>
               </label>
             </div>

             {/* قسم صورة المنتج (مستودع الأصول الرقمية حصرياً) */}
             <div className="md:col-span-2 bg-slate-50/80 p-6 rounded-2xl border border-gray-100">
               <div className="flex items-center justify-between mb-4">
                 <div>
                   <label className="block text-sm font-black text-slate-800">صورة المنتج <span className="text-red-500">*</span></label>
                   <p className="text-xs text-slate-500 font-bold mt-0.5">يتم اختيار صور المنتجات حصرياً من مستودع الأصول الرقمية</p>
                 </div>
                 <button
                   type="button"
                   onClick={() => setIsMediaPickerOpen(true)}
                   className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-purple-600 text-white hover:bg-purple-700 transition-all shadow-sm cursor-pointer hover:shadow-md"
                 >
                   <FolderGit2 className="w-4 h-4" />
                   تصفح مستودع الأصول
                 </button>
               </div>

               <div className="mt-2">
                 {formData.image ? (
                   <div className="flex flex-col sm:flex-row items-center gap-6 p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
                     <div className="relative w-32 h-32 rounded-2xl overflow-hidden border-2 border-emerald-500/30 shadow-sm bg-slate-50 flex-shrink-0 group">
                       <img src={formData.image} alt="معاينة المنتج" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                       <div className="absolute bottom-1.5 right-1.5 bg-emerald-600 text-white p-1 rounded-lg shadow-sm">
                         <CheckCircle2 className="w-4 h-4" />
                       </div>
                     </div>

                     <div className="flex-1 text-right space-y-2 w-full">
                       <div className="flex items-center gap-2">
                         <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                           <CheckCircle2 className="w-3.5 h-3.5" />
                           محددة من مستودع الأصول
                         </span>
                       </div>
                       <p className="text-xs font-mono text-slate-500 truncate max-w-md dir-ltr text-right" title={formData.image}>
                         {formData.image}
                       </p>
                       <div className="flex items-center gap-2 pt-2">
                         <button
                           type="button"
                           onClick={() => setIsMediaPickerOpen(true)}
                           className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                         >
                           <FolderGit2 className="w-3.5 h-3.5 text-purple-600" />
                           تغيير الصورة
                         </button>
                         <button
                           type="button"
                           onClick={() => setFormData(prev => ({ ...prev, image: '' }))}
                           className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                         >
                           <Trash2 className="w-3.5 h-3.5" />
                           إزالة الصورة
                         </button>
                       </div>
                     </div>
                   </div>
                 ) : (
                   <div
                     onClick={() => setIsMediaPickerOpen(true)}
                     className={`p-8 rounded-2xl border-2 border-dashed ${fieldErrors.image ? 'border-red-400 bg-red-50/20' : 'border-purple-200 bg-purple-50/30 hover:bg-purple-50/60'} transition-all cursor-pointer text-center flex flex-col items-center justify-center group`}
                   >
                     <div className="w-14 h-14 rounded-2xl bg-purple-100 group-hover:bg-purple-200 text-purple-600 flex items-center justify-center mb-3 transition-colors shadow-xs">
                       <FolderGit2 className="w-7 h-7" />
                     </div>
                     <h4 className="text-sm font-black text-purple-950 mb-1">انقر هنا لاختيار صورة من مستودع الأصول الرقمية</h4>
                     <p className="text-xs font-bold text-slate-500 max-w-sm">
                       يمكنك اختيار الصورة أو رفعها وحفظها في مستودع الأصول لإعادة استخدامها بسهولة في أي مكان
                     </p>
                   </div>
                 )}

                 {fieldErrors.image && (
                   <p className="text-red-500 text-xs font-bold mt-2">صورة المنتج مطلوبة من مستودع الأصول لحفظ المنتج</p>
                 )}
               </div>
             </div>

             <div className="md:col-span-2">
               <label className="block text-sm font-black text-slate-700 mb-3 ml-2">وصف تفصيلي</label>
               <textarea
                 value={formData.description}
                 onChange={e => setFormData({...formData, description: e.target.value})}
                 className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-5 py-4 outline-none focus:border-[#1b4332] focus:bg-white transition-all font-bold text-slate-900 resize-none h-32"
                 placeholder="اكتب وصفاً جذاباً للمنتج ومواصفاته الفنية..."
               ></textarea>
             </div>
           </div>
         </div>

         {/* المخزون والأرقام */}
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
           <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
             <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
               <span className="w-2 h-6 bg-blue-500 rounded-full inline-block"></span>
               المخزون والتكلفة
             </h3>
             <div className="space-y-6">
               <div>
                 <label className="block text-sm font-black text-slate-700 mb-3 ml-2">رمز المنتج الفريد (SKU)</label>
                 <input
                   value={formData.sku}
                   onChange={e => setFormData({...formData, sku: e.target.value})}
                   placeholder="مثال: LGT-100"
                   className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-5 py-4 outline-none focus:border-[#1b4332] transition-all font-bold text-slate-900"
                   dir="ltr"
                 />
               </div>
               <div>
                  <label className="block text-sm font-black text-blue-700 mb-3 ml-2">الكمية المتوفرة (Stock) <span className="text-red-500">*</span></label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={e => setFormData({...formData, stock: e.target.value})}
                    onKeyDown={preventNonNumericInput}
                    className={`w-full bg-blue-50/50 border ${fieldErrors.stock ? 'border-red-500' : 'border-blue-100'} rounded-2xl px-5 py-4 outline-none focus:border-blue-400 transition-all font-bold text-blue-900`}
                    dir="ltr"
                  />
               </div>
               <div>
                  <label className="block text-sm font-black text-red-700 mb-3 ml-2">تكلفة الشراء (للمحاسبة) <span className="text-red-500">*</span></label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="any"
                    value={formData.cost}
                    onChange={e => setFormData({...formData, cost: e.target.value})}
                    onKeyDown={preventNonNumericDecimalInput}
                    className={`w-full bg-red-50/50 border ${fieldErrors.cost ? 'border-red-500' : 'border-red-100'} rounded-2xl px-5 py-4 outline-none focus:border-red-400 transition-all font-bold text-red-900`}
                    dir="ltr"
                  />
               </div>
             </div>
           </div>

           <div className="bg-emerald-50/60 rounded-3xl p-8 border border-emerald-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
             <h3 className="text-lg font-black text-emerald-900 mb-6 flex items-center gap-2">
               <span className="w-2 h-6 bg-emerald-500 rounded-full inline-block"></span>
               إعدادات التسعير والبيع
             </h3>
             <div className="space-y-6">
               <div>
                 <label className="block text-sm font-black text-emerald-900 mb-3 ml-2">السعر للجمهور <span className="text-red-500">*</span></label>
                 <input
                   type="number"
                   required
                   min="0"
                   step="any"
                   value={formData.price}
                   onChange={e => {
                     setFormData({...formData, price: e.target.value});
                     if (fieldErrors.price) setFieldErrors({...fieldErrors, price: false});
                   }}
                   onKeyDown={preventNonNumericDecimalInput}
                   onPaste={preventNonNumericDecimalPaste}
                   className={`w-full bg-white border ${fieldErrors.price ? 'border-red-500' : 'border-emerald-200'} rounded-2xl px-5 py-4 outline-none focus:border-emerald-500 transition-all font-bold text-emerald-900 text-lg shadow-sm`}
                   dir="ltr"
                 />
                 {fieldErrors.price && <p className="text-red-500 text-xs font-bold mt-1">السعر حقل إجباري مطلوب</p>}

                {formData.price && parseFloat(formData.price) > 0 && formData.cost !== '' && (
                  <div className="p-4 bg-white/90 rounded-2xl border border-emerald-200 space-y-1.5 shadow-xs mt-4">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-emerald-900">مؤشر الربحية التقديرية:</span>
                      <span className={parseFloat(formData.price) - parseFloat(formData.cost) >= 0 ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                        {(parseFloat(formData.price) - parseFloat(formData.cost)).toFixed(2)} شيكل
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                      <span>هامش الربح لكل قطعة:</span>
                      <span className="font-mono dir-ltr">
                        {Math.round(((parseFloat(formData.price) - parseFloat(formData.cost)) / parseFloat(formData.price)) * 100)}%
                      </span>
                    </div>
                  </div>
                )}
               </div>
             </div>
           </div>

           </div>

           {/* قسم العروض والخصومات الحصرية */}
           <div className="bg-amber-50/60 rounded-3xl p-8 border border-amber-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] space-y-6">
             <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
               <h3 className="text-lg font-black text-amber-950 flex items-center gap-2">
                 <span className="w-2 h-6 bg-amber-500 rounded-full inline-block"></span>
                 إعدادات الخصومات والعروض الحصرية
               </h3>
               <label className="relative inline-flex items-center cursor-pointer">
                 <input
                   type="checkbox"
                   checked={formData.isOffer}
                   onChange={e => {
                     const checked = e.target.checked;
                     setFormData(prev => ({
                       ...prev,
                       isOffer: checked,
                       isFeaturedOffer: checked ? prev.isFeaturedOffer : false,
                       offerPrice: checked ? prev.offerPrice : ''
                     }));
                   }}
                   className="sr-only peer"
                 />
                 <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                 <span className="mr-3 text-sm font-black text-amber-950">تفعيل العرض / الخصم الخاص</span>
               </label>
             </div>

             {formData.isOffer && (
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-amber-200/60">
                 <div>
                   <label className="block text-sm font-black text-amber-950 mb-2">
                     سعر العرض المخفض <span className="text-red-500">*</span>
                   </label>
                   <input
                     type="number"
                     min="0"
                     step="any"
                     value={formData.offerPrice}
                     onChange={e => {
                       const val = e.target.value;
                       setFormData(prev => ({ ...prev, offerPrice: val }));
                       if (fieldErrors.offerPrice) setFieldErrors(prev => ({ ...prev, offerPrice: false }));
                     }}
                     onKeyDown={preventNonNumericDecimalInput}
                     onPaste={preventNonNumericDecimalPaste}
                     placeholder="مثال: 80"
                     className={`w-full bg-white border ${fieldErrors.offerPrice ? 'border-red-500' : 'border-amber-300'} rounded-2xl px-5 py-4 outline-none focus:border-amber-600 font-bold text-amber-950 text-lg shadow-sm`}
                     dir="ltr"
                   />
                   {fieldErrors.offerPrice && <p className="text-red-500 text-xs font-bold mt-1">يرجى تحديد سعر عرض صحيح</p>}
                   {formData.price && formData.offerPrice && parseFloat(formData.offerPrice) < parseFloat(formData.price) && (
                     <p className="text-xs font-bold text-emerald-700 mt-2 flex items-center gap-1">
                       <CheckCircle2 className="w-4 h-4" />
                       نسبة الخصم: {Math.round((1 - parseFloat(formData.offerPrice) / parseFloat(formData.price)) * 100)}%
                     </p>
                   )}
                 </div>

                 <div className="flex items-center">
                   <label className="flex items-center gap-3 p-4 bg-white/80 border border-amber-200 rounded-2xl cursor-pointer hover:bg-white transition-all w-full">
                     <input
                       type="checkbox"
                       checked={formData.isFeaturedOffer}
                       onChange={e => setFormData(prev => ({ ...prev, isFeaturedOffer: e.target.checked }))}
                       className="w-5 h-5 rounded text-amber-600 focus:ring-amber-500 border-amber-300"
                     />
                     <div>
                       <span className="block text-sm font-black text-amber-950">تثبيت كعرض مميز بالصفحة الرئيسية</span>
                       <span className="block text-xs font-bold text-amber-700/80 mt-0.5">يُعرض في قسم العروض الحصرية والبارزة بالصفحة الرئيسية</span>
                     </div>
                   </label>
                 </div>
               </div>
             )}
           </div>

         {/* الأزرار */}
         <div className="flex items-center gap-4 pt-4 border-t border-gray-100">
           <button
             disabled={submitting}
             type="submit"
             className="flex items-center justify-center gap-2 flex-grow sm:flex-grow-0 sm:w-64 bg-slate-900 hover:bg-emerald-700 text-white px-8 py-4 rounded-2xl font-black transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
           >
             <Save className="w-5 h-5" />
             {submitting ? 'جاري الحفظ...' : (isEditing ? 'تحديث المنتج' : 'إضافة المنتج')}
           </button>
           <Link to="/admin/products" className="flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-slate-700 px-8 py-4 rounded-2xl font-black transition-colors">
             إلغاء
           </Link>
         </div>
       </form>

      {isMediaPickerOpen && (
        <MediaPickerModal
          isOpen={isMediaPickerOpen}
          onClose={() => setIsMediaPickerOpen(false)}
          allowedTypes={["IMAGE"]}
          title="اختر صورة المنتج من مستودع الأصول الرقمية"
          onSelect={(asset) => {
            const selectedUrl = asset.url || asset.thumbnailUrl || "";
            if (selectedUrl) {
              setFormData((prev) => ({ ...prev, image: selectedUrl }));
              setFieldErrors((prev) => ({ ...prev, image: false }));
              toast("تم تطبيق صورة المنتج من مستودع الأصول بنجاح", "success");
            }
            setIsMediaPickerOpen(false);
          }}
        />
      )}
    </motion.div>
  );
};


