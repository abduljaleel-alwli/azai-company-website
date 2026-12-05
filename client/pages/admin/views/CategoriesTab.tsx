import { useStore } from '@client/context/StoreContext';
import { useUi } from '@client/context/UiContext';
import React, { useState } from 'react';
import { 
  Trash2, Plus, Package, Edit2, X, AlertCircle, Check, 
  Folder, Folders, ToggleLeft, Layers, ArrowLeft, ArrowUpRight, 
  Search, Settings, Grid, Tag, Sparkles, RefreshCw, Barcode, Eye, EyeOff, LayoutGrid
} from 'lucide-react';
import { cn } from '@client/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { CategoryIcon } from '@client/components/CategoryIcon';
import { Category } from '@shared/types';
import { Portal } from '@client/components/Portal';

const SUGGESTED_ICONS = [
  { label: 'شموع وعطور', value: 'fa-solid fa-fire-flame-curved' },
  { label: 'تيرازو وخرسانة', value: 'fa-solid fa-cubes' },
  { label: 'قوالب وأدوات', value: 'fa-solid fa-shapes' },
  { label: 'فن وزخرفة', value: 'fa-solid fa-palette' },
  { label: 'أوراق وكتب', value: 'fa-solid fa-book-open' },
  { label: 'هدايا وتغليف', value: 'fa-solid fa-gift' },
  { label: 'أخشاب وفتائل', value: 'fa-solid fa-tree' },
  { label: 'خامات وزيوت', value: 'fa-solid fa-flask' }
];

export const CategoriesTab = () => {
  const { categories=[], addCategory, updateCategory, deleteCategory } = useStore();
  const { toast, confirm } = useUi();
  
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('');
  const [newSortOrder, setNewSortOrder] = useState<number>(0);
  const [parentSubInput, setParentSubInput] = useState<{ [key: string]: string }>({});
  
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [editSortOrder, setEditSortOrder] = useState<number>(0);
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editParentId, setEditParentId] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openEdit = (c: Category) => {
    setEditingCategory(c);
    setEditName(c.name);
    setEditIcon(c.image || ''); // Use image for icon
    setEditSortOrder(c.sortOrder || 0);
    setEditIsActive(c.isActive !== false);
    setEditParentId(c.parentId || null);
    setErrorMsg(null);
  };

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await addCategory({ name: newCatName, parentId: null, image: newCatIcon, sortOrder: newSortOrder, isActive: true });
      setNewCatName('');
      setNewCatIcon('');
      setNewSortOrder(0);
      toast('تم إضافة التصنيف الرئيسي بنجاح', 'success');
    } catch(err: any) {
      setErrorMsg(err.message || 'خطأ في إضافة التصنيف');
      toast(err.message || 'خطأ في إضافة التصنيف', 'error');
    }
  };

  const handleAddSub = async (parentId: string) => {
    const subName = parentSubInput[parentId];
    if (!subName?.trim()) return;
    try {
      await addCategory({ name: subName, parentId, sortOrder: 0, isActive: true });
      setParentSubInput({ ...parentSubInput, [parentId]: '' });
      toast('تم إضافة التصنيف الفرعي بنجاح', 'success');
    } catch(err: any) {
      toast(err.message || 'خطأ في إضافة التصنيف الفرعي', 'error');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    try {
      await updateCategory(editingCategory.id, {
        name: editName,
        image: editIcon,
        sortOrder: editSortOrder,
        isActive: editIsActive,
        parentId: editParentId
      });
      setEditingCategory(null);
      toast('تم تعديل التصنيف بنجاح', 'success');
    } catch(err: any) {
      setErrorMsg(err.message || 'خطأ في تعديل التصنيف');
      toast(err.message || 'خطأ في تعديل التصنيف', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const isConfirmed = await confirm('هل أنت متأكد من حذف هذا التصنيف بالكامل؟');
    if (!isConfirmed) return;
    try {
      await deleteCategory(id);
      toast('تم حذف التصنيف بنجاح', 'success');
    } catch(err: any) {
       setErrorMsg(err?.response?.data?.error || err.message || 'لا يمكن حذف التصنيف');
       toast(err?.response?.data?.error || err.message || 'لا يمكن حذف التصنيف', 'error');
       setTimeout(() => setErrorMsg(null), 5000);
    }
  };

  const parentCategories = categories.filter(c => !c.parentId).sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0));
  const subCategoriesCount = categories.filter(c => c.parentId).length;
  const inactiveCount = categories.filter(c => c.isActive === false).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-10 relative" dir="rtl">
       
       {/* Error Alert Bar */}
       <AnimatePresence>
         {errorMsg && (
           <motion.div 
             initial={{ opacity: 0, y: -20, scale: 0.95 }}
             animate={{ opacity: 1, y: 0, scale: 1 }}
             exit={{ opacity: 0, y: -20, scale: 0.95 }}
             className="fixed top-8 left-8 right-8 md:left-auto md:right-8 z-50 bg-rose-50 border border-rose-200 text-rose-800 px-6 py-4 rounded-2xl shadow-xl flex items-center justify-between gap-3"
           >
             <div className="flex items-center gap-3">
               <AlertCircle className="w-5 h-5 text-rose-600"/>
               <span className="font-bold text-xs">{errorMsg}</span>
             </div>
             <button onClick={() => setErrorMsg(null)} className="p-1 rounded-full hover:bg-rose-100 transition-colors">
               <X className="w-4 h-4 text-rose-600" />
             </button>
           </motion.div>
         )}
       </AnimatePresence>

       {/* Edit Modal */}
       <Portal>
         <AnimatePresence>
           {editingCategory && (
             <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }} 
               className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto" 
               dir="rtl"
             >
                <motion.div 
                  initial={{ scale: 0.95, y: 20 }} 
                  animate={{ scale: 1, y: 0 }} 
                  exit={{ scale: 0.95, y: 20 }} 
                  className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl relative border border-slate-100 overflow-y-auto max-h-[90vh]"
                >
                   {/* Top Glowing Blur */}
                   <div className="absolute top-0 right-0 w-44 h-44 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
                   
                   <button 
                     onClick={() => setEditingCategory(null)} 
                     className="absolute top-6 left-6 text-slate-400 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 p-2.5 rounded-xl transition-all cursor-pointer"
                   >
                      <X className="w-5 h-5"/>
                   </button>

                   <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center shadow-md">
                         <Settings className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                         <h2 className="text-lg font-black text-slate-800">تعديل ضبط التصنيف</h2>
                         <p className="text-[10px] font-bold text-slate-400">تعديل المسميات، الأيكونات، الترتيب والتبعية لهرمية العرض</p>
                      </div>
                   </div>
                   
                   <form onSubmit={handleUpdate} className="space-y-4 relative z-10">
                      <div>
                        <label className="block text-xs font-black text-slate-700 mb-2">اسم التصنيف <span className="text-rose-500">*</span></label>
                        <input 
                          type="text" 
                          required 
                          value={editName} 
                          onChange={e => setEditName(e.target.value)} 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all" 
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-black text-slate-700 mb-2">رمز أو أيقونة التصنيف (رابط صورة أو كلاس FontAwesome)</label>
                        <input 
                          type="text" 
                          value={editIcon} 
                          onChange={e => setEditIcon(e.target.value)} 
                          placeholder="مثال: https://... أو fa-solid fa-bolt" 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono text-left text-xs text-slate-700 transition-all" 
                          dir="ltr" 
                        />
                        
                        {/* suggested icons picker */}
                        <div className="mt-2.5 flex flex-wrap gap-1.5" dir="rtl">
                           <span className="text-[9px] font-bold text-slate-400 mt-1 ml-1">مقترح:</span>
                           {SUGGESTED_ICONS.map(i => (
                              <button
                                key={i.value}
                                type="button"
                                onClick={() => setEditIcon(i.value)}
                                className="text-[10px] font-extrabold px-2.5 py-1 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg border border-slate-200 text-slate-600 transition-colors cursor-pointer"
                              >
                                 {i.label}
                              </button>
                           ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                         <div>
                           <label className="block text-xs font-black text-slate-700 mb-2">ترتيب العرض (0 للأعلى)</label>
                           <input 
                             type="number" 
                             value={editSortOrder} 
                             onChange={e => setEditSortOrder(Number(e.target.value))} 
                             className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all" 
                           />
                         </div>
                         
                         {/* Allow moving subcategory to another parent if it is subcategory */}
                         {editingCategory.parentId !== null ? (
                           <div>
                             <label className="block text-xs font-black text-slate-700 mb-2">التصنيف الأب</label>
                             <select 
                               value={editParentId || ''} 
                               onChange={e => setEditParentId(e.target.value || null)} 
                               className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer"
                             >
                                {parentCategories.map(p => (
                                  <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                             </select>
                           </div>
                         ) : (
                           <div className="flex flex-col justify-end pb-1">
                              <span className="text-[10px] font-extrabold text-slate-400 bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl text-center">
                                 تصنيف أب رئيسي
                              </span>
                           </div>
                         )}
                      </div>

                      <div className="bg-slate-50 flex items-center justify-between p-4 rounded-xl border border-slate-200/60">
                         <label htmlFor="editActiveCheck" className="font-black text-xs text-slate-700 cursor-pointer select-none">تصنيف نشط ومرئي للعملاء في المتجر الإلكتروني</label>
                         <input 
                           type="checkbox" 
                           id="editActiveCheck" 
                           checked={editIsActive} 
                           onChange={e => setEditIsActive(e.target.checked)} 
                           className="w-5 h-5 rounded-lg accent-emerald-600 focus:ring-0 cursor-pointer" 
                         />
                      </div>

                      <div className="pt-4 mt-6 border-t border-slate-100 flex gap-3">
                         <button 
                           type="submit" 
                           className="flex-grow bg-slate-900 hover:bg-emerald-700 text-white py-3.5 rounded-xl text-xs font-black transition-colors cursor-pointer shadow-md shadow-slate-900/5 hover:shadow-emerald-700/10"
                         >
                            حفظ التعديلات الفخمة
                         </button>
                         <button 
                           type="button" 
                           onClick={() => setEditingCategory(null)} 
                           className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                         >
                            إلغاء التعديل
                         </button>
                      </div>
                   </form>
                </motion.div>
             </motion.div>
           )}
         </AnimatePresence>
       </Portal>

       {/* Luxury Header Card */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-sky-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-950/10 shrink-0">
                <LayoutGrid className="w-6 h-6 text-emerald-400" />
             </div>
             <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">هيكلة وتصنيفات المنتجات</h2>
                   <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-250">تعديل معتمد</span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1.5 flex items-center gap-1">
                   إدارة شجرة التصنيفات الأساسية ومجموعات السلع وتعديل أيقونات FontAwesome والفرعيات
                </p>
             </div>
          </div>
       </div>

       {/* Bento Stats Rail */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1: Main Parent Categories */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">التصنيفات الرئيسية (الأب)</p>
                <p className="text-2xl font-black text-slate-800">{parentCategories.length} <span className="text-xs text-slate-400 font-bold">نموذج أساسي</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600">
                <Folders className="w-5 h-5 text-slate-700" />
             </div>
          </div>

          {/* Card 2: Subcategories */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">التصنيفات الفرعية</p>
                <p className="text-2xl font-black text-slate-800">{subCategoriesCount} <span className="text-xs text-slate-400 font-bold">فرع نشط</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <Folder className="w-5 h-5" />
             </div>
          </div>

          {/* Card 3: Hidden/Inactive */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">تصنيفات مخفية ومؤرشفة</p>
                <p className="text-2xl font-black text-rose-600">{inactiveCount} <span className="text-xs text-slate-400 font-bold">مجموع غير مرئي</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
                <EyeOff className="w-5 h-5" />
             </div>
          </div>
       </div>

       {/* Main Dashboard Layout split */}
       <div className="flex flex-col-reverse lg:flex-row gap-8 items-start">
          
          {/* Left Column: Categories and their sub branches */}
          <div className="flex-1 space-y-6 w-full">
            {parentCategories.map(parentCat => {
              const subCats = categories.filter(c => c.parentId === parentCat.id).sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0));
              const isCatActive = parentCat.isActive !== false;

              return (
                <div 
                  key={parentCat.id} 
                  className={cn(
                    "bg-white rounded-[2rem] border transition-all relative overflow-hidden group/card shadow-[0_12px_40px_rgba(0,0,0,0.01)] hover:shadow-md",
                    isCatActive ? "border-slate-200/60" : "border-slate-200 opacity-80"
                  )}
                >
                  
                  {/* Subtle Top glow on cards */}
                  <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-l from-slate-200 via-slate-100 to-slate-200/20" />
                  
                  {/* Parent Cat Row */}
                  <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 bg-slate-50/20">
                     
                     <div className="flex items-center gap-4 w-full md:w-auto">
                        {/* Visual Icon Box */}
                        <div className="w-12 h-12 bg-white hover:bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-200/85 overflow-hidden shrink-0 shadow-inner">
                          <CategoryIcon 
                            iconString={parentCat.image} 
                            className="text-lg text-slate-700 max-w-full max-h-full" 
                            fallbackClassName="w-6 h-6 text-slate-400" 
                          />
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-black text-base text-slate-800">{parentCat.name}</h3>
                            <span className="text-[9px] bg-slate-100 font-extrabold px-1.5 py-0.5 rounded text-slate-500 font-mono" dir="ltr">
                              أولوية: {parentCat.sortOrder || 0}
                            </span>
                          </div>
                          <p className="text-[10.5px] font-bold text-slate-450 mt-1">يحتوي على {subCats.length} تصنيف فرعي مسجل</p>
                        </div>
                     </div>

                     <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto border-t md:border-t-0 border-slate-100 pt-3 md:pt-0">
                         {isCatActive ? (
                             <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black px-2.5 py-1 rounded-lg shrink-0">نشط</span>
                         ) : (
                             <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-black px-2.5 py-1 rounded-lg shrink-0">مخفي بالمتجر</span>
                         )}

                         <div className="flex items-center gap-2 shrink-0">
                           <button 
                             onClick={() => openEdit(parentCat)} 
                             className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-900 hover:text-white hover:border-transparent transition-all cursor-pointer shadow-sm"
                             title="تعديل تفاصيل التصنيف"
                           >
                              <Edit2 className="w-3.5 h-3.5" />
                           </button>
                           <button 
                             onClick={() => handleDelete(parentCat.id)} 
                             className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center hover:bg-rose-600 hover:text-slate-900 hover:border-transparent transition-all cursor-pointer shadow-sm"
                             title="حذف هذا التصنيف بالكامل مع الفرعيات"
                           >
                              <Trash2 className="w-4 h-4" />
                           </button>
                         </div>
                     </div>

                  </div>

                  {/* Subcategories list area */}
                  <div className="p-6 md:p-8 space-y-3 bg-white">
                    {subCats.length > 0 && (
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">قائمة الفروع المرتبطة كخدمة ومستودع:</p>
                    )}
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {subCats.map(subCat => {
                        const isSubActive = subCat.isActive !== false;
                        return (
                          <div 
                            key={subCat.id} 
                            className={cn(
                              "hover:bg-slate-50/70 transition-all rounded-xl p-4 flex justify-between items-center group/item border",
                              isSubActive ? "bg-slate-50/40 border-slate-200/60" : "bg-slate-50/20 border-slate-200 opacity-70"
                            )}
                          >
                             <span className="font-black text-xs text-slate-750 flex items-center gap-2.5">
                               <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: isSubActive ? '#facc15' : '#cbd5e1' }} />
                               {subCat.name}
                               <span className="text-[9.5px] font-mono text-slate-400 bg-white border border-slate-200 px-1 py-0.5 rounded">
                                 #{subCat.sortOrder || 0}
                               </span>
                             </span>

                             {/* Actions visible on hover for desktop, always visible on touch screens */}
                             <div className="flex gap-1.5 opacity-100 md:opacity-0 md:group-hover/item:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => openEdit(subCat)} 
                                  className="text-slate-700 p-1.5 hover:bg-white border border-slate-200/50 rounded-lg transition-colors bg-white shadow-xs cursor-pointer"
                                  title="تعديل"
                                >
                                   <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => handleDelete(subCat.id)} 
                                  className="text-rose-500 p-1.5 hover:bg-rose-50 border border-slate-200/50 hover:border-rose-100 rounded-lg transition-colors bg-white shadow-xs cursor-pointer"
                                  title="حذف الفرع"
                                >
                                   <Trash2 className="w-3.5 h-3.5" />
                                </button>
                             </div>
                             
                          </div>
                        );
                      })}
                    </div>
                    
                    {subCats.length === 0 && (
                      <div className="text-center py-6 bg-slate-50/50 rounded-2xl border border-slate-100 text-slate-400 leading-relaxed">
                         <span className="text-xs font-bold text-slate-400 block">لا تتوفر فروع فرعية حالياً لهذا التصنيف</span>
                         <span className="text-[10px] text-slate-400 block mt-1">يمكنك استخدام شريط الملحق بالأسفل لموازنة المجموعات</span>
                      </div>
                    )}
                  </div>

                  {/* Add Sub Category Panel at the bottom of card */}
                  <div className="p-4 bg-slate-50/40 border-t border-slate-100 rounded-b-[2rem] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 md:gap-3">
                     <input
                       type="text"
                       placeholder="كتابة اسم التصنيف الفرعي المباشر هنا..."
                       value={parentSubInput[parentCat.id] || ''}
                       onChange={e => setParentSubInput({...parentSubInput, [parentCat.id]: e.target.value})}
                       onKeyDown={e => {
                         if (e.key === 'Enter') handleAddSub(parentCat.id);
                       }}
                       className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 placeholder:text-slate-400 transition-all text-right h-11"
                       dir="rtl"
                     />
                     <button
                       onClick={() => handleAddSub(parentCat.id)}
                       className="bg-emerald-700 hover:bg-slate-900 text-white px-6 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-[#1b4332]/5 hover:shadow-slate-900/10 shrink-0 h-11"
                     >
                       <Plus className="w-4 h-4" />
                       إضافة فرع
                     </button>
                  </div>

                </div>
              );
            })}
            
            {parentCategories.length === 0 && (
               <div className="text-center py-20 bg-white rounded-[2.5rem] border border-dashed border-slate-200 p-10">
                  <Package className="w-14 h-14 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-700 font-black text-md">لا توجد تصنيفات معرفة بعد في قاعدة البيانات</p>
                  <p className="text-slate-400 text-xs font-semibold mt-2 max-w-sm mx-auto">ابدأ بضبط أول كتالوج تجاري وأضف تصنيفات الأجهزة عبر اللوحة الفرعية الجانبية مباشرة.</p>
               </div>
            )}
          </div>
          
          {/* Right Column: Sticky form for adding primary parent category */}
          <div className="w-full lg:w-[400px] max-w-2xl mx-auto lg:max-w-none shrink-0 lg:sticky lg:top-8 bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_45px_rgba(0,0,0,0.015)] relative overflow-hidden">
             
             {/* Gradient glow top side */}
             <div className="absolute top-0 right-12 w-32 h-32 bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />
             
             <div className="flex items-center justify-between pb-5 border-b border-slate-100 mb-6">
                <div>
                  <h3 className="font-black text-md text-slate-800">تصنيف رئيسي جديد</h3>
                  <p className="text-[10px] font-bold text-slate-400 mt-1">إنشاء تصنيف أب لأول مرة لتقسيم الكتالوج والسلع</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Plus className="w-5 h-5 text-emerald-600" />
                </div>
             </div>

             <form onSubmit={handleAddParent} className="space-y-4">
                <div>
                   <label className="block text-xs font-black text-slate-700 mb-2">اسم التصنيف <span className="text-rose-500">*</span></label>
                   <input
                     type="text"
                     required
                     placeholder="مثال: دورات الذكاء الاصطناعي والتطوير"
                     value={newCatName}
                     onChange={e => setNewCatName(e.target.value)}
                     className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 placeholder:text-slate-400 text-right h-11"
                   />
                </div>
                
                <div>
                   <label className="block text-xs font-black text-slate-700 mb-2">أيقونة التصنيف (رابط URL أو كود FontAwesome)</label>
                   <input
                     type="text"
                     value={newCatIcon}
                     onChange={e => setNewCatIcon(e.target.value)}
                     placeholder="fa-solid fa-bolt"
                     className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono text-left text-xs text-slate-700 placeholder:text-slate-400 h-11"
                     dir="ltr"
                   />
                   
                   {/* suggested icon fast click helper */}
                   <div className="mt-2.5 flex flex-wrap gap-1.5" dir="rtl">
                     <span className="text-[9px] font-bold text-slate-400 mt-1 ml-1">مقترح:</span>
                     {SUGGESTED_ICONS.map(i => (
                        <button
                          key={i.value}
                          type="button"
                          onClick={() => setNewCatIcon(i.value)}
                          className="text-[9.5px] font-black px-2 py-0.5 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 rounded-md border border-slate-200 text-slate-500 transition-all cursor-pointer whitespace-nowrap"
                        >
                           {i.label}
                        </button>
                     ))}
                   </div>
                </div>

                <div>
                   <label className="block text-xs font-black text-slate-700 mb-2">ترتيب العرض بالأولوية</label>
                   <input
                     type="number"
                     value={newSortOrder}
                     onChange={e => setNewSortOrder(Number(e.target.value))}
                     className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-xs text-slate-800 text-right h-11"
                   />
                   <p className="text-[10px] text-slate-400 font-bold mt-1.5">الرقم الأقل يظهر في بداية شجرة التصنيفات في المتجر الرئيسي.</p>
                </div>

                <div className="pt-4 border-t border-slate-100">
                   <button 
                     type="submit" 
                     className="w-full bg-slate-900 hover:bg-emerald-700 hover:shadow-emerald-700/10 text-white rounded-xl py-3.5 text-xs font-black transition-all shadow-md shadow-slate-950/5 flex items-center justify-center gap-1.5 cursor-pointer"
                   >
                     إنشاء وإضافة للتصنيفات
                     <Plus className="w-4 h-4"/>
                   </button>
                </div>
             </form>

          </div>

       </div>

    </div>
  );
};
