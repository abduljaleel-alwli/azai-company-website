import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Share2, X, Link2, Check, Mail } from 'lucide-react';
import { cn } from '@client/lib/utils';

export interface ProductShareMenuProps {
  title: string;
  description?: string;
  url?: string;
  className?: string;
}

export const ProductShareMenu: React.FC<ProductShareMenuProps> = ({
  title,
  description = '',
  url,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const shareUrl = typeof window !== 'undefined' ? (url || window.location.href) : '';
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(`${title} - ${description.slice(0, 100)}`);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setIsOpen(false);
      }, 1800);
    } catch {
      // Fallback
    }
  };

  const closeMenu = () => setIsOpen(false);

  return (
    <div ref={containerRef} className={cn('relative inline-flex items-center justify-center', className)}>
      {/* Trigger Button - Salla style circular button */}
      <button
        type="button"
        id="product-share-trigger-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'إغلاق قائمة المشاركة' : 'مشاركة المنتج'}
        className={cn(
          'w-10 h-10 rounded-full border flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md cursor-pointer',
          isOpen
            ? 'bg-[#fbd700] border-[#fbd700] text-black shadow-lg shadow-[#fbd700]/20'
            : 'bg-[#181818] border-white/10 text-white/70 hover:text-[#fbd700] hover:border-[#fbd700]/40 hover:bg-[#222]'
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.div
              key="close-icon"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <X className="w-4 h-4" />
            </motion.div>
          ) : (
            <motion.div
              key="share-icon"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Share2 className="w-4 h-4" />
            </motion.div>
          )}
        </AnimatePresence>
      </button>

      {/* Floating Pill Badge for Social Media */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -4 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={cn(
              'absolute z-50 top-12 right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2',
              'bg-[#181818]/95 backdrop-blur-md border border-white/15 shadow-2xl',
              'rounded-2xl sm:rounded-full py-2 px-2.5 sm:py-3.5 sm:px-2',
              'flex flex-row sm:flex-col items-center gap-2 sm:gap-3 text-white',
              'max-w-[calc(100vw-32px)] overflow-x-auto no-scrollbar'
            )}
          >
            {/* 1. Facebook */}
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              title="مشاركة عبر فيسبوك"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-[#1877F2] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>

            {/* 2. X (Twitter) */}
            <a
              href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              title="مشاركة عبر منصة إكس (تويتر)"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>

            {/* 3. WhatsApp */}
            <a
              href={`https://api.whatsapp.com/send?text=${encodedText}%20${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              title="مشاركة عبر واتساب"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-[#25D366] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
              </svg>
            </a>

            {/* 4. Email */}
            <a
              href={`mailto:?subject=${encodedTitle}&body=${encodedText}%0A${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              title="مشاركة عبر البريد الإلكتروني"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-[#fbd700] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <Mail className="w-4 h-4 stroke-[1.75]" />
            </a>

            {/* Responsive Divider */}
            <div className="w-px h-4 sm:w-4 sm:h-px bg-white/10 mx-0.5 sm:my-0.5 sm:mx-0 shrink-0" />

            {/* 5. Copy Link */}
            <button
              type="button"
              onClick={handleCopyLink}
              title={copied ? 'تم النسخ!' : 'نسخ رابط المنتج'}
              className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer',
                copied
                  ? 'bg-[#fbd700] text-black font-bold'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              )}
            >
              {copied ? <Check className="w-4 h-4 text-black stroke-2" /> : <Link2 className="w-4 h-4" />}
            </button>

            {/* Copied Tooltip Notification */}
            {copied && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute -bottom-9 sm:-bottom-8 whitespace-nowrap px-2.5 py-1 rounded-full bg-[#242424] text-[#fbd700] border border-[#fbd700]/30 text-[10px] font-bold shadow-lg"
              >
                تم نسخ الرابط!
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
