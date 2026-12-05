import React from 'react';

interface RouteFallbackProps {
  variant?: 'page' | 'dashboard' | 'admin' | 'inline';
}

/**
 * RouteFallback
 * High-performance, accessible, zero-layout-shift (Zero CLS) loading skeleton
 * for lazy-loaded route boundaries.
 */
export const RouteFallback: React.FC<RouteFallbackProps> = ({ variant = 'page' }) => {
  if (variant === 'inline') {
    return (
      <div 
        className="w-full py-8 flex items-center justify-center animate-pulse" 
        role="status" 
        aria-label="جاري التحميل..."
      >
        <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
          <div className="w-4 h-4 border-2 border-brand-accent/30 border-t-brand-accent rounded-full animate-spin" />
          <span>جاري تجهيز المحتوى...</span>
        </div>
      </div>
    );
  }

  if (variant === 'dashboard' || variant === 'admin') {
    return (
      <div 
        className="w-full flex-1 p-6 sm:p-8 space-y-6 animate-pulse"
        role="status" 
        aria-label="جاري تحميل الصفحة..."
      >
        {/* Header Skeleton */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200/60">
          <div className="space-y-2">
            <div className="h-6 w-48 bg-slate-200/80 rounded-lg" />
            <div className="h-3.5 w-72 bg-slate-100 rounded-md" />
          </div>
          <div className="h-9 w-28 bg-slate-200/60 rounded-xl" />
        </div>

        {/* Metric Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-100/80 border border-slate-200/50 rounded-2xl p-4 flex flex-col justify-between">
              <div className="h-4 w-20 bg-slate-200/70 rounded" />
              <div className="h-7 w-24 bg-slate-300/60 rounded-lg" />
            </div>
          ))}
        </div>

        {/* Content Body Skeleton */}
        <div className="h-96 bg-slate-100/60 border border-slate-200/50 rounded-2xl p-6 flex flex-col gap-4">
          <div className="h-5 w-40 bg-slate-200/80 rounded" />
          <div className="h-px bg-slate-200/40 my-1" />
          <div className="space-y-3 flex-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-10 bg-slate-200/40 rounded-xl w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Public Page Skeleton (Zero CLS)
  return (
    <div 
      className="min-h-[70vh] w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-pulse"
      role="status" 
      aria-label="جاري تحميل الصفحة..."
    >
      {/* Top Banner / Hero Skeleton */}
      <div className="w-full h-44 sm:h-56 bg-slate-100/80 rounded-3xl border border-slate-200/60 p-8 flex flex-col justify-center space-y-3">
        <div className="h-7 w-56 bg-slate-200/90 rounded-lg" />
        <div className="h-4 w-96 max-w-full bg-slate-200/60 rounded" />
      </div>

      {/* Grid Content Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white border border-slate-200/70 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="h-44 bg-slate-100 rounded-xl" />
            <div className="space-y-2">
              <div className="h-5 bg-slate-200/80 rounded-md w-3/4" />
              <div className="h-3.5 bg-slate-100 rounded w-1/2" />
            </div>
            <div className="h-9 bg-slate-100 rounded-xl w-full" />
          </div>
        ))}
      </div>
    </div>
  );
};
