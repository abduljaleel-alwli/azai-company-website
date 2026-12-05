import React, { useState, useEffect, useRef } from 'react';
import { 
  Trash2, MailOpen, Mail, AlertCircle, Search, Inbox, Send, 
  Archive, Star, Clock, MoreVertical, Flag, ArrowLeft, ArrowRight, 
  CornerUpLeft, Check, Loader2, RefreshCw, Layers, ShieldCheck,
  User, Calendar, MailQuestion, Compass, ChevronDown, CheckCircle, Trash, X,
  BadgeAlert, Sparkles, Filter, Info
} from 'lucide-react';
import { useUi } from '@client/context/UiContext';
import { Message } from '@shared/types';
import { cn } from '@client/lib/utils';
import useSWRInfinite from 'swr/infinite';
import { motion, AnimatePresence } from 'motion/react';
import { Portal } from '@client/components/Portal';
import { fetchApi } from '@client/services/api';

const fetcher = (url: string) => fetchApi(url.replace(/^\/api/, ''));

const PAGE_SIZE = 20;

const getAvatarGradient = (name: string) => {
  const gradients = [
    'from-emerald-450 to-teal-600 text-teal-850 bg-emerald-50 border border-emerald-100',
    'from-indigo-400 to-indigo-650 text-indigo-850 bg-indigo-50 border border-indigo-100',
    'from-sky-400 to-blue-600 text-blue-800 bg-sky-50 border border-sky-100',
    'from-violet-400 to-fuchsia-600 text-fuchsia-800 bg-fuchsia-50 border border-fuchsia-100',
    'from-amber-400 to-orange-600 text-amber-800 bg-amber-50 border border-amber-100',
    'from-rose-450 to-pink-600 text-rose-800 bg-rose-50 border border-rose-100',
    'from-slate-750 to-slate-900 text-slate-800 bg-slate-50 border border-slate-150'
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
};

export const MessagesTab: React.FC = () => {
  const { confirm, toast } = useUi();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Custom dialog editor states
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeName, setComposeName] = useState('');
  const [composeEmail, setComposeEmail] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  
  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setSelectedMessageId(null);
    }, 450);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const getKey = (pageIndex: number, previousPageData: any) => {
    if (previousPageData && !previousPageData.messages.length) return null;
    return `/api/admin/messages?page=${pageIndex + 1}&limit=${PAGE_SIZE}&filter=${filter}&search=${searchQuery}`; 
  };

  const { data, error, isLoading, isValidating, size, setSize, mutate } = useSWRInfinite(getKey, fetcher, {
    revalidateOnFocus: false,
  });

  const messages = data ? data.flatMap(pageData => pageData.messages) : [];
  const stats = data?.[0]?.stats || { totalAll: 0, totalUnread: 0 };
  const isEmpty = data?.[0]?.messages?.length === 0;
  const isReachingEnd = isEmpty || (data && data[data.length - 1]?.messages?.length < PAGE_SIZE);

  const selectedMessage = messages.find((m: Message) => m.id === selectedMessageId);

  const listInnerRef = useRef<HTMLDivElement>(null);
  const onScroll = () => {
    if (listInnerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = listInnerRef.current;
      if (scrollTop + clientHeight >= scrollHeight - 40 && !isReachingEnd && !isValidating) {
        setSize(size + 1);
      }
    }
  };

  const handleMarkRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const msg = messages.find(m => m.id === id);
    if (msg?.isRead) return;

    if (data) {
      const updatedData = [...data];
      for (const page of updatedData) {
        const msgIndex = page.messages.findIndex((m: Message) => m.id === id);
        if (msgIndex !== -1) {
          page.messages[msgIndex].isRead = true;
          break;
        }
      }
      mutate(updatedData, false);
    }

    try {
      await fetchApi(`/admin/messages/${id}/read`, {
        method: 'PUT'
      });
      mutate();
    } catch (err) {
      console.error('Failed to mark as read', err);
      toast('حدث خطأ أثناء تعديل حالة قراءة الرسالة', 'error');
      mutate();
    }
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!(await confirm('هل أنت متأكد من حذف هذه الرسالة نهائياً؟'))) return;
    
    if (data) {
      const updatedData = [...data];
      for (const page of updatedData) {
        page.messages = page.messages.filter((m: Message) => m.id !== id);
      }
      mutate(updatedData, false);
    }
    if (selectedMessageId === id) setSelectedMessageId(null);

    try {
      await fetchApi(`/admin/messages/${id}`, {
        method: 'DELETE'
      });
      toast('تم حذف رسالة الزائر بنجاح وأزيلت من السحابة', 'success');
      mutate();
    } catch (err) {
      console.error('Failed to delete message', err);
      toast('فشل حذف المراسلة المحددة', 'error');
      mutate();
    }
  };

  // Luxury composers
  const handleOpenComposeNew = () => {
    setComposeName('');
    setComposeEmail('');
    setComposeSubject('');
    setComposeBody('');
    setIsComposeOpen(true);
  };

  const handleOpenComposeReply = (msg: Message) => {
    setComposeName(msg.name || "زائر المنصة");
    setComposeEmail(msg.email);
    setComposeSubject(`RE: ${msg.subject || 'طلب استفسار ودعم فني'}`);
    setComposeBody(`مرحباً ${msg.name || 'عزيزنا العميل'},\n\nلقد تلقينا استفسارك الكريم والذي نصه:\n> "${msg.content}"\n\nوردنا هو:\n\n\n\n---\nفريق المبيعات وخدمة العملاء | إليكتروبرو`);
    setIsComposeOpen(true);
    if (!msg.isRead) {
      handleMarkRead(msg.id);
    }
  };

  const handleSendCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeEmail) {
      toast('يرجى تحديد البريد المستهدف', 'error');
      return;
    }
    const subjectEncoded = encodeURIComponent(composeSubject);
    const bodyEncoded = encodeURIComponent(composeBody);
    window.location.href = `mailto:${composeEmail}?subject=${subjectEncoded}&body=${bodyEncoded}`;
    setIsComposeOpen(false);
    toast('تم صياغة الفاتورة أو الرد بنجاح، يرجى إتمام الإرسال عبر تطبيق البريد المفتوح', 'success');
  };

  return (
    <div 
      className="flex flex-col h-[calc(100vh-130px)] lg:h-[calc(100vh-175px)] min-h-[500px] bg-slate-50 rounded-3xl border border-slate-200/60 shadow-lg relative overflow-hidden text-right leading-relaxed admin-dashboard-wrapper font-sans" 
      dir="rtl"
    >
      
      {/* Dynamic Ultra Premium Header (Hides on mobile details view to prevent clashing / double headers) */}
      <div className={cn(
        "bg-white border-b border-slate-200/60 flex flex-col gap-4 p-4 sm:p-5 lg:py-4 lg:px-6 flex-shrink-0 z-20 relative transition-all duration-300",
        selectedMessageId ? "hidden md:flex" : "flex"
      )}>
         <div className="absolute top-0 right-1/3 w-[300px] h-full bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />
         
         {/* Row 1: Title & Action Button */}
         <div className="flex flex-row items-center justify-between w-full gap-3">
            {/* Title Section */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
               <div className="w-9 h-9 sm:w-11 sm:h-11 bg-slate-900 rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-md shadow-slate-950/10 shrink-0">
                  <Inbox className="w-5 h-5 text-emerald-450" />
               </div>
               <div className="min-w-0">
                  <h2 className="text-sm sm:text-base md:text-lg font-black text-slate-900 tracking-tight leading-tight truncate">الوارد ورسائل الدعم</h2>
                  <p className="text-[10px] text-slate-400 font-bold hidden xs:block mt-0.5 truncate font-sans">تواصل وسجل المراسلات بنقرة واحدة مع مستخدمين وزوار المنصة</p>
               </div>
            </div>

            {/* New Message Button */}
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              className="bg-slate-900 hover:bg-slate-950 text-white font-black px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl transition-all shadow-md shadow-slate-950/10 flex items-center justify-center gap-1.5 text-xs shrink-0 cursor-pointer select-none"
              onClick={handleOpenComposeNew}
            >
               <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-450" />
               <span className="text-[11px] sm:text-xs">رسالة جديدة</span>
            </motion.button>
         </div>

         {/* Row 2: Tabs Filters & Search Bar */}
         <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 w-full border-t border-slate-100 pt-3 sm:pt-4 md:pt-3">
            {/* Tabs Filter (Horizontal Scroll support on super-narrow views) */}
            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/50 shrink-0 self-start overflow-x-auto max-w-full scrollbar-none" style={{ scrollbarWidth: 'none' }}>
              {/* All */}
              <button
                type="button"
                onClick={() => { setFilter('ALL'); setSelectedMessageId(null); setSize(1); }}
                className={cn(
                  "px-2.5 py-1.5 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border shrink-0",
                  filter === 'ALL'
                    ? "bg-white text-slate-900 shadow-sm border-slate-200/60 font-black"
                    : "text-slate-500 hover:text-slate-900 hover:bg-white/40 border-transparent"
                )}
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">كل الوارد</span>
                {stats.totalAll > 0 ? (
                  <span className="bg-slate-100 text-slate-700 text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-md font-extrabold leading-none shrink-0">
                    {stats.totalAll}
                  </span>
                ) : (
                  <span className="text-slate-350 text-[10px] font-bold leading-none shrink-0">—</span>
                )}
              </button>

              {/* Unread */}
              <button
                type="button"
                onClick={() => { setFilter('UNREAD'); setSelectedMessageId(null); setSize(1); }}
                className={cn(
                  "px-2.5 py-1.5 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border shrink-0",
                  filter === 'UNREAD'
                    ? "bg-emerald-600 text-slate-900 shadow-xs border-emerald-600 font-extrabold"
                    : "text-slate-500 hover:text-emerald-700 hover:bg-white/40 border-transparent"
                )}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">غير مقروء</span>
                {stats.totalUnread > 0 ? (
                  <span className={cn(
                    "text-[9px] px-1.5 py-0.5 rounded-md font-extrabold leading-none animate-pulse shrink-0",
                    filter === 'UNREAD' ? "bg-white/20 text-slate-900" : "bg-emerald-600 text-slate-900"
                  )}>
                    {stats.totalUnread}
                  </span>
                ) : (
                  <span className="text-slate-350 text-[10px] font-bold leading-none shrink-0">—</span>
                )}
              </button>

              {/* Read */}
              <button
                type="button"
                onClick={() => { setFilter('READ'); setSelectedMessageId(null); setSize(1); }}
                className={cn(
                  "px-2.5 py-1.5 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border shrink-0",
                  filter === 'READ'
                    ? "bg-amber-500 text-slate-900 shadow-xs border-amber-500 font-extrabold"
                    : "text-slate-500 hover:text-amber-700 hover:bg-white/40 border-transparent"
                )}
              >
                <MailOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">المقروءة</span>
              </button>
            </div>

            {/* Search Input Bar - Dynamic Expansion & Compact */}
            <div className="relative w-full md:w-60 lg:w-72 mt-1 md:mt-0">
               <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
               <input 
                 type="text" 
                 placeholder="ابحث بالاسم، العنوان أو البريد..." 
                 value={searchInput}
                 onChange={e => setSearchInput(e.target.value)}
                 className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-11 py-2 text-xs font-semibold text-slate-700 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:bg-white transition-all text-right placeholder:text-slate-400"
               />
               {searchInput && (
                 <button 
                   type="button"
                   onClick={() => setSearchInput('')}
                   className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"
                 >
                   <X className="w-3 h-3" />
                 </button>
               )}
            </div>
         </div>
      </div>

      <div className="flex flex-1 w-full overflow-hidden">

         {/* Middle Pane - Mail List Panel */}
         <div className={cn(
            "border-l border-slate-200/60 bg-white flex flex-col transition-all duration-300 relative",
            selectedMessageId ? "hidden md:flex md:w-[310px] lg:w-[340px] flex-shrink-0 flex-grow-0" : "flex flex-1 md:flex-none md:w-[310px] lg:w-[340px] flex-shrink-0 flex-grow-0"
         )}>
           
           {/* Mail list control headers */}
           <div className="p-4 border-b border-slate-100 flex flex-col gap-3 bg-white/80 backdrop-blur-sm z-15 sticky top-0">
              <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                     <button 
                       type="button"
                       onClick={handleOpenComposeNew} 
                       className="hidden" 
                       title="إنشاء رسالة"
                     >
                        <Send className="w-4 h-4 text-slate-800" />
                     </button>
                     
                     <button 
                       type="button"
                       onClick={() => mutate()} 
                       className={cn(
                         "p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 border border-slate-150 rounded-xl transition-all cursor-pointer",
                         isValidating ? "rotate-180 text-emerald-600 border-emerald-100 bg-emerald-50/50" : ""
                       )}
                       title="مزامنة فورية"
                     >
                        <RefreshCw className={cn("w-3.5 h-3.5 transition-transform duration-700", isValidating ? "animate-spin" : "")} />
                     </button>
                  </div>
                  
                  <span className="text-[10px] bg-slate-50 border border-slate-150 text-slate-600 font-black px-2.5 py-1 rounded-lg">
                     {messages.length} رسالة بالصفحة
                  </span>
              </div>
              
              {/* Mobile horizontal Filters */}
              <div className="hidden" style={{ scrollbarWidth: 'none' }}>
                 <button 
                   type="button"
                   onClick={() => { setFilter('ALL'); setSelectedMessageId(null); setSize(1); }} 
                   className={cn(
                     "px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all border cursor-pointer shadow-xs", 
                     filter === 'ALL' ? "bg-slate-900 border-slate-900 text-white" : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-105"
                   )}
                 >
                    الكل ({stats.totalAll})
                 </button>
                 
                 <button 
                   type="button"
                   onClick={() => { setFilter('UNREAD'); setSelectedMessageId(null); setSize(1); }} 
                   className={cn(
                     "px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all border cursor-pointer shadow-xs", 
                     filter === 'UNREAD' ? "bg-emerald-650 border-emerald-700 text-slate-900" : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-105"
                   )}
                 >
                    غير مقروء ({stats.totalUnread})
                 </button>
                 
                 <button 
                   type="button"
                   onClick={() => { setFilter('READ'); setSelectedMessageId(null); setSize(1); }} 
                   className={cn(
                     "px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all border cursor-pointer shadow-xs", 
                     filter === 'READ' ? "bg-amber-600 border-amber-655 text-slate-900" : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-105"
                   )}
                 >
                    المقروءة
                 </button>
              </div>
           </div>

           {/* Scrollable message item feed container */}
           <div 
             className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/20" 
             onScroll={onScroll} 
             ref={listInnerRef}
           >
              {isLoading && size === 1 ? (
                 <div className="p-12 flex flex-col items-center justify-center text-center">
                    <Loader2 className="w-8 h-8 text-slate-700 animate-spin mb-4" />
                    <p className="text-xs text-slate-500 font-extrabold">تحميل الرسائل الواردة...</p>
                 </div>
              ) : error ? (
                 <div className="p-10 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                       <AlertCircle className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="font-black text-sm text-slate-800">حدث خطأ أثناء تحميل البريد</p>
                       <p className="text-xs text-slate-450 font-bold mt-1">تأكد من تصاريح الدخول للشبكة.</p>
                    </div>
                 </div>
              ) : messages.length === 0 ? (
                 <div className="p-14 flex flex-col items-center justify-center text-center gap-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-150 shadow-inner">
                       <Inbox className="w-7 h-7 text-slate-300" />
                    </div>
                    <div>
                       <p className="font-black text-sm text-slate-650">لا يوجد رسائل دعم</p>
                       <p className="text-xs text-slate-450 font-bold mt-1 max-w-[200px] mx-auto leading-relaxed">
                          قد تكون قمت بفلترة كافة المحتويات، أو لم يسجل الزوار أي اتصالات حالياً.
                       </p>
                    </div>
                 </div>
              ) : (
                 <div className="divide-y divide-slate-100">
                    <AnimatePresence initial={false}>
                       {messages.map((msg, index) => {
                          const isSelected = selectedMessageId === msg.id;
                          const isUnread = !msg.isRead;
                          const avatarStyle = getAvatarGradient(msg.name || "A");
                          
                          return (
                             <motion.div 
                               initial={{ opacity: 0, y: 10 }}
                               animate={{ opacity: 1, y: 0 }}
                               exit={{ opacity: 0, scale: 0.95 }}
                               transition={{ duration: 0.18, delay: Math.min(index * 0.02, 0.35) }}
                               key={msg.id}
                               onClick={() => {
                                 setSelectedMessageId(msg.id);
                                 if (isUnread) handleMarkRead(msg.id);
                                }}
                               className={cn(
                                 "p-4 cursor-pointer transition-all relative border-r-4 text-right flex items-start gap-3 select-none",
                                 isSelected 
                                   ? "bg-slate-100/90 border-slate-900 shadow-[inset_0_2px_4px_rgba(0,0,0,0.015)]" 
                                   : "hover:bg-slate-50 border-transparent bg-white"
                               )}
                             >
                                {/* Mini Round Initials Icon */}
                                <div className={cn(
                                  "w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 bg-gradient-to-br shadow-inner",
                                  avatarStyle
                                )}>
                                   {(msg.name || "م").charAt(0).toUpperCase()}
                                </div>
 
                                <div className="flex-1 min-w-0">
                                   <div className="flex items-center justify-between gap-1 mb-1">
                                      <span className={cn(
                                        "text-xs truncate max-w-[140px]", 
                                        isUnread ? "font-black text-slate-900" : "font-bold text-slate-700"
                                      )}>
                                         {msg.name || "زائر مجهول"}
                                      </span>
                                      
                                      <span className={cn(
                                        "text-[9px] font-mono whitespace-nowrap", 
                                        isUnread ? "font-black text-emerald-650" : "text-slate-450 font-bold"
                                      )}>
                                         {new Date(msg.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}
                                      </span>
                                   </div>
 
                                   <p className={cn(
                                      "text-[11px] truncate mb-1", 
                                      isUnread ? "font-black text-slate-850" : "font-semibold text-slate-600"
                                   )}>
                                      {msg.subject || "(بدون عنوان موضوع)"}
                                   </p>
 
                                   <p className="text-[10px] text-slate-400 truncate leading-relaxed">
                                      {msg.content}
                                   </p>
                                </div>
 
                                {/* Custom Unread Glowing Breathing Indicator */}
                                {isUnread && (
                                   <div className="relative flex h-2 w-2 mt-1.5 shrink-0 ml-1">
                                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                   </div>
                                )}
                             </motion.div>
                          );
                       })}
                    </AnimatePresence>
                    
                    {isValidating && !isReachingEnd && (
                       <div className="p-4 flex justify-center w-full bg-slate-50/40">
                          <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
                       </div>
                    )}
                 </div>
              )}
           </div>
         </div>

         {/* Right Pane - Mail Content Panel */}
         <div className={cn(
            "flex-1 bg-white flex flex-col min-w-0 relative h-full",
            !selectedMessageId ? "hidden md:flex items-center justify-center bg-slate-50/10" : "flex"
         )}>
            {!selectedMessage ? (
               <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 bg-slate-50/30 overflow-hidden">
                  <div className="absolute top-0 right-1/4 w-[350px] h-[350px] bg-emerald-500/5 rounded-full blur-[90px] pointer-events-none" />
                  <div className="absolute bottom-12 left-1/4 w-[250px] h-[250px] bg-slate-500/5 rounded-full blur-[70px] pointer-events-none" />
                  
                  <div className="relative z-10 space-y-4 max-w-sm select-none">
                     <div className="w-20 h-20 bg-white border border-slate-150 rounded-[2rem] flex items-center justify-center shadow-md shadow-slate-900/5 mx-auto">
                        <Mail className="w-8 h-8 text-teal-400 animate-pulse" />
                     </div>
                     <div>
                        <h3 className="font-extrabold text-sm text-slate-800">تصفح وقراءة اتصالات الدعم</h3>
                        <p className="text-[11px] text-slate-400 font-bold mt-2 leading-relaxed">
                           انقر على أي رسالة واردة من يسار اللوحة لتفقد المحتوى البريدي، تقديم الحلول للزبائن، أو إرسال رد دعم مباشر من المنصة الآن.
                        </p>
                     </div>
                  </div>
               </div>
            ) : (
               <div className="flex flex-col h-full bg-white relative">
                  
                  {/* Interactive Mail Premium Body Grid */}
                  <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 custom-scrollbar relative bg-slate-50/20">
                     
                     {/* Mail Topic Subject Header with Inline Actions */}
                     <div className="border-b border-slate-200/60 pb-6 relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                         <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-3">
                               {/* Mobile Screen Back Arrow Button */}
                               <button 
                                 type="button"
                                 onClick={() => setSelectedMessageId(null)} 
                                 className="md:hidden p-1.5 text-slate-650 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                                 title="العودة للقائمة"
                               >
                                  <ArrowRight className="w-5 h-5 text-slate-700" />
                               </button>
                               <span className="inline-flex py-1 px-2.5 bg-white border border-slate-200 text-slate-600 text-[10px] font-black rounded-lg select-none">
                                  الرسالة الواردة لقسم الدعم الفني
                               </span>
                            </div>
                            
                            <h1 className="text-base sm:text-lg md:text-xl lg:text-2xl font-black text-slate-950 leading-snug">
                                {selectedMessage.subject || "(بدون إدراج موضوع من المرسل)"}
                             </h1>
                         </div>

                         {/* Action Buttons embedded directly in details header */}
                         <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                            {/* Mark as read / Check status Icon Button */}
                            <button 
                              type="button"
                              onClick={(e) => handleMarkRead(selectedMessage.id, e)} 
                              disabled={selectedMessage.isRead}
                              className={cn(
                                "p-2.5 px-3.5 border rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-black select-none shadow-xs",
                                selectedMessage.isRead 
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-100/70" 
                                  : "bg-white text-slate-600 border-slate-200 hover:text-emerald-700 hover:bg-emerald-50 hover:border-emerald-100"
                              )}
                              title="تأشير كمقروء"
                            >
                               <CheckCircle className="w-4 h-4 shrink-0 text-emerald-500" />
                               <span>{selectedMessage.isRead ? "تمت قراءتها" : "علم كمقروء"}</span>
                            </button>

                            {/* Trash Icon Button */}
                            <button 
                              type="button"
                              onClick={(e) => handleDelete(selectedMessage.id, e)} 
                              className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-100 rounded-xl transition-all cursor-pointer shadow-xs" 
                              title="مسح الرسالة نهائياً"
                            >
                               <Trash className="w-4 h-4 text-rose-505" />
                            </button>
                         </div>
                     </div>

                     {/* Sender Profile Metadata Info Card */}
                     <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/60 flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10 shadow-sm">
                        <div className="flex items-center gap-3 sm:gap-4">
                           <div className={cn(
                             "w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-xs sm:text-base shadow-inner shrink-0 bg-gradient-to-br",
                             getAvatarGradient(selectedMessage.name || "A")
                           )}>
                              {(selectedMessage.name || "A").charAt(0).toUpperCase()}
                           </div>
                           <div className="min-w-0">
                                                    <p className="font-black text-slate-950 text-sm sm:text-base leading-tight">{selectedMessage.name}</p>
                              <p className="text-xs text-slate-500 font-medium mt-1 inline-flex items-center gap-1 select-all bg-white border border-slate-200/50 px-2.5 py-1 rounded-md max-w-full break-all whitespace-pre-wrap" dir="ltr">
                                 &lt;{selectedMessage.email}&gt;
                              </p>
                           </div>
                        </div>
   
                        <div className="flex flex-col items-end text-right shrink-0">
                           <span className="text-[10px] text-slate-400 font-black inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>تاريخ الإرسال:</span>
                           </span>
                           <span className="text-[10px] text-slate-600 font-mono font-black mt-1" dir="ltr">
                              {new Date(selectedMessage.createdAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}
                           </span>
                        </div>
                     </div>
  
                     {/* Highly readable beautiful message body paper */}
                     <div className="relative z-10 bg-white border border-slate-200/65 p-5 sm:p-8 md:p-11 rounded-3xl shadow-sm min-h-[200px] max-w-5xl shadow-xs">
                        <div className="text-slate-800 leading-8 sm:leading-9 font-medium whitespace-pre-wrap text-xs sm:text-sm md:text-base selection:bg-slate-900 selection:text-white tracking-wide" dir="auto">
                           {selectedMessage.content}
                        </div>
                     </div>

                     {/* Premium Quick Interactive Action Area - INLINE AT THE END OF THE SCROLLABLE CONTENT */}
                     <div className="relative z-10 bg-white p-5 rounded-3xl border border-slate-200/60 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 max-w-5xl">
                        <div className="flex items-start gap-2 max-w-md">
                           <MailQuestion className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                           <p className="text-[10px] text-slate-550 font-extrabold leading-normal text-right">
                              صياغة رد مباشر يتيح لك توجيه رسائل فنية، إرسال الفواتير والمتابعة مع الزبون عبر محرر الويب الافتراضي وصندوق بريد حسابك المعتمد.
                           </p>
                        </div>

                        <motion.button 
                           whileHover={{ scale: 1.02 }}
                           whileTap={{ scale: 0.98 }}
                           type="button"
                           onClick={() => handleOpenComposeReply(selectedMessage)}
                           className="w-full sm:w-auto px-5 py-2.5 bg-slate-900 hover:bg-slate-950 text-white font-black rounded-xl sm:rounded-2xl transition-all shadow-md shadow-slate-950/5 flex items-center justify-center gap-2 text-xs shrink-0 cursor-pointer"
                        >
                           <CornerUpLeft className="w-4 h-4 text-emerald-405 shrink-0" />
                           <span className="truncate">الرد ومتابعة البريد</span>
                           <span className="hidden lg:inline truncate max-w-[150px] font-medium opacity-80">({selectedMessage.email})</span>
                        </motion.button>
                     </div>

                  </div>
               </div>
            )}
         </div>
      </div>

      {/* Premium Support Response Composer Modal Dialouge */}
      <Portal>
        <AnimatePresence>
          {isComposeOpen && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto text-right" dir="rtl">
               <motion.div 
                  initial={{ scale: 0.96, opacity: 0, y: 15 }} 
                  animate={{ scale: 1, opacity: 1, y: 0 }} 
                  exit={{ scale: 0.96, opacity: 0, y: 15 }} 
                  className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-xl shadow-2xl relative border border-slate-200/55 overflow-y-auto max-h-[92vh]"
               >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
                  
                  <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
                     <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
                           <Send className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-450" />
                        </div>
                        <div className="min-w-0">
                           <h2 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">صياغة رد دعم فني</h2>
                           <p className="text-[10px] font-bold text-slate-500 mt-1 truncate">قم بتحرير الرد وسيقوم النظام بتوجيهك لبريد الزبون</p>
                        </div>
                     </div>
                     
                     <button 
                       type="button"
                       onClick={() => setIsComposeOpen(false)} 
                       className="text-slate-400 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 p-2 rounded-xl transition-all cursor-pointer shrink-0"
                     >
                        <X className="w-4 h-4"/>
                     </button>
                  </div>
                  
                  <form onSubmit={handleSendCompose} className="space-y-4">
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                           <label className="block text-xs font-black text-slate-500">اسم المستلم أو العضو</label>
                           <div className="relative">
                              <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                              <input 
                                type="text" 
                                value={composeName} 
                                onChange={e => setComposeName(e.target.value)} 
                                placeholder="اسم الزبون" 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-10 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 text-xs text-slate-800 font-bold transition-all text-right" 
                              />
                           </div>
                        </div>

                        <div className="space-y-1.5">
                           <label className="block text-xs font-black text-slate-550">البريد الإلكتروني للوجهة <span className="text-rose-500">*</span></label>
                           <div className="relative">
                              <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                              <input 
                                type="email" 
                                required
                                value={composeEmail} 
                                onChange={e => setComposeEmail(e.target.value)} 
                                placeholder="client@domain.com" 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-10 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 text-xs text-slate-800 font-bold transition-all text-left" 
                                dir="ltr" 
                              />
                           </div>
                        </div>
                     </div>

                     <div className="space-y-1.5">
                        <label className="block text-xs font-black text-slate-555">عنوان وموضوع الرسالة <span className="text-rose-500">*</span></label>
                        <input 
                          type="text" 
                          required
                          value={composeSubject} 
                          onChange={e => setComposeSubject(e.target.value)} 
                          placeholder="مثال: بخصوص طلب الصيانة أو استفسار الشراء" 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 text-xs text-slate-800 font-bold transition-all text-right" 
                        />
                     </div>

                     <div className="space-y-1.5">
                        <label className="block text-xs font-black text-slate-555">محتوى الإرشاد الدعمي والرسالة <span className="text-rose-500">*</span></label>
                        <textarea 
                          required
                          rows={6}
                          value={composeBody} 
                          onChange={e => setComposeBody(e.target.value)} 
                          placeholder="اكتب تفاصيل الرد والمبيعات هنا..." 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 text-xs text-slate-700 font-semibold leading-relaxed transition-all text-right h-40 resize-none" 
                        />
                     </div>

                     <div className="bg-emerald-50 border border-emerald-100/70 p-4 rounded-xl text-[10px] text-emerald-800 font-bold leading-relaxed flex items-start gap-2 select-none">
                        <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                        <p>
                           عند النقر على زر الإرسال، سيتم تشكيل الرسالة ونقله لعميل بريدك المعتمد لتعبئتها وإتمام المراسلة الفورية لضمان أعلى خصوصية وأمان.
                        </p>
                     </div>

                     <div className="flex gap-3 pt-2">
                        <button 
                           type="button"
                           onClick={() => setIsComposeOpen(false)}
                           className="flex-1 py-3 text-slate-600 hover:bg-slate-100 font-bold text-xs rounded-xl border border-slate-200 transition-all cursor-pointer text-center"
                        >
                           إلغاء التحرير
                        </button>
                        <button 
                           type="submit"
                           className="flex-1 py-3 bg-slate-900 hover:bg-slate-950 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                        >
                           <Send className="w-3.5 h-3.5 text-emerald-450 shrink-0" />
                           <span>إرسال ومتابعة كمسؤول</span>
                        </button>
                     </div>
                  </form>
               </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

    </div>
  );
};
