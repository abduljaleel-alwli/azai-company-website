import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Maximize2, X, ZoomIn, ZoomOut, RotateCcw, Package, Sparkles, Eye } from 'lucide-react';
import { Portal } from '@client/components/Portal';
import { cn } from '@client/lib/utils';

export interface ProductImageGalleryProps {
  image: string;
  name: string;
  className?: string;
  isFeatured?: boolean;
  hasDiscount?: boolean;
  discountPercentage?: number;
  stock?: number;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  image,
  name,
  className = '',
  hasDiscount = false,
  discountPercentage = 0,
  stock = 1,
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeView, setActiveView] = useState<'fit' | 'fill' | 'detail'>('fit');
  
  // Interactive Magnifier States
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Fullscreen Modal Zoom & Pan States
  const [modalZoom, setModalZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || hasError) return;
    const { left, top, width, height } = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setMousePos({ x, y });
  };

  const handleZoomIn = () => setModalZoom((prev) => Math.min(prev + 0.5, 3.5));
  const handleZoomOut = () => setModalZoom((prev) => Math.max(prev - 0.5, 1));
  const handleResetZoom = () => {
    setModalZoom(1);
    setPanPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (modalZoom <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - panPosition.x, y: e.clientY - panPosition.y };
  };

  const handleModalMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || modalZoom <= 1) return;
    setPanPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (modalZoom <= 1 || e.touches.length !== 1) return;
    setIsDragging(true);
    const touch = e.touches[0];
    dragStartRef.current = { x: touch.clientX - panPosition.x, y: touch.clientY - panPosition.y };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || modalZoom <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setPanPosition({
      x: touch.clientX - dragStartRef.current.x,
      y: touch.clientY - dragStartRef.current.y,
    });
  };

  const handleTouchEnd = () => setIsDragging(false);

  useEffect(() => {
    if (!isFullscreen) {
      setModalZoom(1);
      setPanPosition({ x: 0, y: 0 });
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      if (e.key === '+' || e.key === '=') handleZoomIn();
      if (e.key === '-') handleZoomOut();
      if (e.key === '0') handleResetZoom();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  return (
    <div className={cn('w-full flex flex-col gap-4', className)}>
      {/* Main Image Stage */}
      <div
        ref={containerRef}
        id="product-gallery-main-stage"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onMouseMove={handleMouseMove}
        onClick={() => !hasError && setIsFullscreen(true)}
        className={cn(
          'relative w-full aspect-square sm:aspect-[4/5] lg:aspect-square',
          'rounded-3xl overflow-hidden bg-[#141414] border border-white/10',
          'flex items-center justify-center select-none shadow-[0_4px_24px_-4px_rgba(0,0,0,0.5)]',
          !hasError && 'cursor-zoom-in'
        )}
      >
        {/* Subtle Ambient Studio Glow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(251,215,0,0.06),transparent_70%)] pointer-events-none" />

        {/* Loading Skeleton */}
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#181818] animate-pulse">
            <div className="w-9 h-9 border-2 border-white/10 border-t-[#fbd700] rounded-full animate-spin" />
          </div>
        )}

        {/* Broken Image Fallback */}
        {hasError ? (
          <div className="flex flex-col items-center justify-center text-center p-8 text-white/40">
            <Package className="w-12 h-12 mb-2 stroke-1 opacity-40 text-white/40" />
            <span className="text-xs font-medium text-white/50">صورة المنتج غير متوفرة حالياً</span>
          </div>
        ) : (
          <div className="relative w-full h-full overflow-hidden flex items-center justify-center p-3 sm:p-5">
            <img
              src={image}
              alt={name}
              loading="eager"
              onLoad={() => setIsLoaded(true)}
              onError={() => {
                setHasError(true);
                setIsLoaded(true);
              }}
              style={
                isHovered && isLoaded
                  ? {
                      transformOrigin: `${mousePos.x}% ${mousePos.y}%`,
                      transform: 'scale(1.75)',
                    }
                  : {
                      transform: activeView === 'detail' ? 'scale(1.3)' : 'scale(1)',
                    }
              }
              className={cn(
                'w-full h-full transition-transform duration-200 ease-out will-change-transform',
                activeView === 'fill' ? 'object-cover' : 'object-contain',
                isLoaded ? 'opacity-100' : 'opacity-0'
              )}
            />
          </div>
        )}

        {/* Badges Overlay (Top Right in RTL) */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 pointer-events-none">
          {hasDiscount && discountPercentage > 0 && (
            <span className="px-3 py-1 bg-rose-500/90 text-white text-xs font-bold rounded-full shadow-md border border-rose-400/30">
              خصم {discountPercentage}%
            </span>
          )}
          {stock <= 0 && (
            <span className="px-3 py-1 bg-black/80 backdrop-blur-md border border-white/15 text-white/90 text-xs font-semibold rounded-full shadow-md">
              نفد من المخزون
            </span>
          )}
        </div>

        {/* Interactive Controls Overlay (Top Left in RTL) */}
        {!hasError && isLoaded && (
          <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFullscreen(true);
              }}
              className="w-9 h-9 rounded-full bg-[#1e1e1e]/90 hover:bg-[#282828] text-white/80 hover:text-[#fbd700] flex items-center justify-center shadow-md border border-white/15 transition-all active:scale-95"
              title="تكبير الصورة ملء الشاشة"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Gallery View Presets & Quick Angles */}
      {!hasError && isLoaded && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveView('fit')}
              className={cn(
                'px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-all border cursor-pointer',
                activeView === 'fit'
                  ? 'bg-white/10 text-[#fbd700] border-[#fbd700]/40 font-semibold shadow-xs'
                  : 'bg-transparent text-white/50 border-transparent hover:bg-white/5 hover:text-white'
              )}
            >
              عرض كامل
            </button>
            <button
              type="button"
              onClick={() => setActiveView('fill')}
              className={cn(
                'px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-all border cursor-pointer',
                activeView === 'fill'
                  ? 'bg-white/10 text-[#fbd700] border-[#fbd700]/40 font-semibold shadow-xs'
                  : 'bg-transparent text-white/50 border-transparent hover:bg-white/5 hover:text-white'
              )}
            >
              تعبئة الإطار
            </button>
            <button
              type="button"
              onClick={() => setActiveView('detail')}
              className={cn(
                'px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-all border cursor-pointer',
                activeView === 'detail'
                  ? 'bg-white/10 text-[#fbd700] border-[#fbd700]/40 font-semibold shadow-xs'
                  : 'bg-transparent text-white/50 border-transparent hover:bg-white/5 hover:text-white'
              )}
            >
              تفاصيل مقربة
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-white/50 hover:text-[#fbd700] transition-colors shrink-0 py-1 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>عرض عالي الدقة</span>
          </button>
        </div>
      )}

      {/* High-Resolution Fullscreen Lightbox Modal */}
      <Portal>
        <AnimatePresence>
          {isFullscreen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[99995] bg-slate-950/90 backdrop-blur-md flex flex-col select-none"
              onClick={() => setIsFullscreen(false)}
              dir="rtl"
            >
              {/* Modal Top Bar */}
              <div
                className="w-full flex items-center justify-between px-3 sm:px-6 py-2.5 sm:py-4 border-b border-white/10 z-20 text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold tracking-wide text-white/90 truncate max-w-[130px] sm:max-w-md">
                    {name}
                  </span>
                  {modalZoom > 1 && (
                    <span className="text-[10px] sm:text-xs bg-white/15 px-2 py-0.5 rounded-full text-white/80 shrink-0">
                      {Math.round(modalZoom * 100)}%
                    </span>
                  )}
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-95"
                    title="تكبير (+)"
                  >
                    <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    disabled={modalZoom <= 1}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all disabled:opacity-40 active:scale-95"
                    title="تصغير (-)"
                  >
                    <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  {modalZoom > 1 && (
                    <button
                      type="button"
                      onClick={handleResetZoom}
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-95"
                      title="إعادة ضبط (0)"
                    >
                      <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  )}
                  <div className="w-px h-4 sm:h-5 bg-white/20 mx-0.5 sm:mx-1" />
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-rose-600/80 text-white flex items-center justify-center transition-all active:scale-95"
                    title="إغلاق (Esc)"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>
              </div>

              {/* Modal Main Viewport */}
              <div
                className={cn(
                  'relative flex-1 w-full flex items-center justify-center overflow-hidden p-2 sm:p-8 touch-none',
                  modalZoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
                )}
                onMouseDown={handleMouseDown}
                onMouseMove={handleModalMouseMove}
                onMouseUp={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onClick={(e) => {
                  if (modalZoom === 1) setIsFullscreen(false);
                  else e.stopPropagation();
                }}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-5xl max-h-[85vh] flex items-center justify-center"
                  style={{
                    transform: `translate(${panPosition.x}px, ${panPosition.y}px) scale(${modalZoom})`,
                    transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                  }}
                >
                  <img
                    src={image}
                    alt={name}
                    className="max-w-full max-h-[85vh] object-contain rounded-xl sm:rounded-2xl shadow-2xl pointer-events-none"
                  />
                </motion.div>
              </div>

              {/* Modal Bottom Helper Bar */}
              <div className="px-3 py-2 text-center text-[10px] sm:text-xs text-white/50 border-t border-white/5 pointer-events-none">
                {modalZoom > 1 ? 'اسحب الصورة للتنقل • اضغط مرتين أو استخدم الزر لإعادة الضبط' : 'استخدم الأزرار للتكبير والتنقل • Esc أو المس الخلفية للإغلاق'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Portal>
    </div>
  );
};
