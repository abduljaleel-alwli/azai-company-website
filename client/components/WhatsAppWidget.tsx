import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useStore } from '@client/context/StoreContext';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'motion/react';
import { useLocation } from 'react-router-dom';

export const WhatsAppWidget: React.FC = () => {
  const { settings } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const widgetRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { scrollY } = useScroll();

  const brandName = settings?.siteName || 'وكالة أزاي';
  const phone = settings?.phone || '+970 59-900-0000';
  const cleanPhone = phone.replace(/[^0-9]/g, '') || '970599000000';
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`مرحباً ${brandName}، أود الاستفسار عن خدماتكم وباقاتكم.`)}`;

  // Efficiently track scroll position via motion's native listener (no re-renders during scroll)
  useMotionValueEvent(scrollY, "change", (latest) => {
    const isHome = location.pathname === '/';
    const threshold = isHome ? 420 : 180;
    
    if (latest > threshold) {
      if (!isVisible) setIsVisible(true);
    } else {
      if (isVisible) {
        setIsVisible(false);
        setIsOpen(false);
      }
    }
  });

  // Handle route change
  useEffect(() => {
    const isHome = location.pathname === '/';
    const currentScroll = window.scrollY || document.documentElement.scrollTop;
    const threshold = isHome ? 420 : 180;
    setIsVisible(currentScroll > threshold);
    setIsOpen(false);
  }, [location.pathname]);

  // Close popup on click outside or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (widgetRef.current && !widgetRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div 
          ref={widgetRef} 
          initial={{ opacity: 0, scale: 0.8, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 24 }}
          transition={{ type: 'spring', stiffness: 350, damping: 26 }}
          style={{ willChange: 'transform, opacity' }}
          className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-50 flex flex-col items-start select-none" 
          dir="rtl"
        >
          <AnimatePresence>
            {isOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                className="mb-3 w-[calc(100vw-2rem)] max-w-[320px] sm:w-80 bg-[#121622]/95 backdrop-blur-xl border border-slate-700/70 rounded-2xl p-4 shadow-[0_15px_40px_rgba(0,0,0,0.6)] text-white"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      {settings?.logo ? (
                        <div className="w-9 h-9 rounded-full bg-slate-900 border border-yellow-400/40 p-1 flex items-center justify-center shadow-sm overflow-hidden">
                          <img 
                            src={settings.logo} 
                            alt={brandName} 
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 text-slate-950 font-black flex items-center justify-center text-xs shadow-sm">
                          {brandName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-[#121622] rounded-full" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-white leading-tight">فريق {brandName}</span>
                      <span className="text-[10px] text-emerald-400 font-medium">متاحون للرد السريع</span>
                    </div>
                  </div>

                  <button 
                    onClick={() => setIsOpen(false)}
                    className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Content Message */}
                <div className="my-3 p-3 bg-slate-900/60 border border-slate-800/60 rounded-xl">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    أهلاً بك! نسعد بالإجابة على استفساراتك ومساعدتك في اختيار أفضل الحلول والخدمات لمشروعك.
                  </p>
                </div>

                {/* Action Button */}
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>محادثة فورية عبر واتساب</span>
                </a>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Trigger Button: Responsive FAB (Icon-only on mobile, compact sleek pill on desktop) */}
          <motion.button
            onClick={() => setIsOpen(!isOpen)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className="group relative flex items-center gap-2.5 p-3 sm:px-4 sm:py-2.5 bg-[#121622]/95 backdrop-blur-md hover:bg-[#181e2e] border border-emerald-500/30 hover:border-emerald-400/70 rounded-full shadow-lg shadow-black/40 cursor-pointer"
            aria-label="تواصل عبر واتساب"
          >
            <div className="relative flex items-center justify-center">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 shadow-sm">
                <MessageCircle className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-slate-950" />
              </div>
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border border-[#121622] rounded-full" />
            </div>

            {/* Text is hidden on small mobile screens to keep the UI clean, shown on sm+ screens */}
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                تواصل معنا
              </span>
              <span className="text-[10px] text-slate-400 font-mono" dir="ltr">
                {phone}
              </span>
            </div>
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
