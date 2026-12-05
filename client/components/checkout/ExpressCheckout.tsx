import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface ExpressCheckoutProps {
  total: number;
  onExpressClick: (wallet: 'apple_pay' | 'google_pay' | 'paypal') => void;
  isPaypalEnabled?: boolean;
}

export const ExpressCheckout: React.FC<ExpressCheckoutProps> = ({
  onExpressClick,
  isPaypalEnabled = true,
}) => {
  return (
    <div className="w-full space-y-4" dir="rtl">
      {/* Clean Apple & Shopify Express Container */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            الدفع السريع
          </span>
          <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>مشفر وآمن 100%</span>
          </span>
        </div>

        {/* Express Wallets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {/* Apple Pay Button - Authentic Apple Dark Luxury */}
          <button
            type="button"
            onClick={() => onExpressClick('apple_pay')}
            className="h-12 px-4 bg-black hover:bg-neutral-900 active:scale-[0.99] text-white rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs focus:outline-hidden focus:ring-2 focus:ring-slate-900/20"
            title="الدفع السريع عبر Apple Pay"
            aria-label="Apple Pay"
          >
            <svg className="h-4.5 w-auto fill-current" viewBox="0 0 170 85">
              <path d="M150.37 13.025c-2.45 2.88-6.35 5.08-10.42 4.75-.54-3.95 1.34-8.08 3.65-10.74 2.56-2.99 6.84-5.18 10.51-4.87.52 4.07-1.25 7.98-3.74 10.86zm-2.02 6.07c-5.75-.34-10.66 3.29-13.43 3.29-2.82 0-7.05-3.13-11.66-3.05-6.03.09-11.6 3.51-14.7 8.94-6.3 10.9-1.61 27.05 4.51 35.84 2.99 4.31 6.53 9.13 11.19 8.96 4.47-.18 6.18-2.9 11.58-2.9 5.39 0 6.94 2.9 11.66 2.81 4.81-.08 7.86-4.39 10.82-8.71 3.44-4.99 4.85-9.85 4.94-10.1-.11-.05-9.48-3.64-9.58-14.49-.1-9.07 7.42-13.43 7.76-13.65-4.26-6.24-10.89-6.95-13.17-7.09v.15zm-45.92-9.74h12.87v47.24h-12.87V9.355zm22.46 22.84c0-8.62 7.04-14.39 17.2-14.39 10.23 0 17.13 5.77 17.13 14.39 0 8.68-6.9 14.45-17.13 14.45-10.16 0-17.2-5.77-17.2-14.45zm22.06 0c0-4.66-3.78-7.98-9.19-7.98-5.34 0-9.12 3.32-9.12 7.98 0 4.73 3.78 8.04 9.12 8.04 5.41 0 9.19-3.31 9.19-8.04zm-86.72 24.4h-12.4v-47.24h18.23c8.98 0 15.05 5.56 15.05 13.91 0 8.42-6.07 14.04-15.05 14.04h-5.83v19.29zm0-26.68h4.79c4.32 0 7.36-2.5 7.36-6.55 0-3.98-3.04-6.48-7.36-6.48h-4.79v13.03zm-27.42 26.68h-12.4v-47.24h18.23c8.98 0 15.05 5.56 15.05 13.91 0 8.42-6.07 14.04-15.05 14.04h-5.83v19.29zm0-26.68h4.79c4.32 0 7.36-2.5 7.36-6.55 0-3.98-3.04-6.48-7.36-6.48h-4.79v13.03z"/>
            </svg>
          </button>

          {/* Google Pay Button */}
          <button
            type="button"
            onClick={() => onExpressClick('google_pay')}
            className="h-12 px-4 bg-white hover:bg-slate-50/90 active:scale-[0.99] text-slate-800 rounded-xl font-medium text-xs flex items-center justify-center gap-2 border border-slate-300 transition-all cursor-pointer shadow-xs focus:outline-hidden focus:ring-2 focus:ring-slate-900/10"
            title="الدفع السريع عبر Google Pay"
            aria-label="Google Pay"
          >
            <span className="font-semibold text-slate-600 text-xs">Pay with</span>
            <svg className="h-4.5 w-auto" viewBox="0 0 40 17" fill="none">
              <path d="M6.16 8.32V11.84H4.76V2.36H8.44C9.33 2.36 10.1 2.68 10.74 3.32C11.39 3.95 11.72 4.74 11.72 5.68C11.72 6.63 11.39 7.42 10.74 8.04C10.1 8.67 9.33 8.98 8.44 8.98H6.16V8.32ZM6.16 3.68V7.66H8.49C9.05 7.66 9.5 7.47 9.87 7.1C10.23 6.72 10.42 6.25 10.42 5.68C10.42 5.11 10.23 4.63 9.87 4.26C9.5 3.88 9.05 3.68 8.49 3.68H6.16Z" fill="#5F6368"/>
              <path d="M15.42 5.73C16.45 5.73 17.27 6 17.88 6.55C18.49 7.11 18.79 7.86 18.79 8.8V12.92H17.45V11.89H17.39C16.81 12.75 16.03 13.18 15.06 13.18C14.23 13.18 13.54 12.94 12.99 12.45C12.44 11.96 12.16 11.34 12.16 10.6C12.16 9.81 12.45 9.2 13.03 8.74C13.61 8.28 14.39 8.05 15.37 8.05C16.23 8.05 16.93 8.21 17.45 8.52V8.21C17.45 7.7 17.24 7.27 16.82 6.92C16.41 6.57 15.93 6.39 15.39 6.39C14.6 6.39 13.97 6.73 13.51 7.4L12.33 6.66C12.98 5.73 14.01 5.73 15.42 5.73ZM13.53 10.63C13.53 11 13.69 11.31 14.01 11.56C14.33 11.81 14.71 11.94 15.16 11.94C15.77 11.94 16.3 11.71 16.76 11.25C17.22 10.79 17.45 10.25 17.45 9.63C17.03 9.3 16.41 9.14 15.59 9.14C14.98 9.14 14.49 9.28 14.11 9.56C13.72 9.83 13.53 10.19 13.53 10.63Z" fill="#5F6368"/>
              <path d="M25.75 6.06L20.89 17.24H19.45L21.28 13.27L18.06 6.06H19.57L21.95 11.78H21.98L24.27 6.06H25.75Z" fill="#5F6368"/>
              <path d="M37.94 7.74C37.94 7.24 37.9 6.76 37.81 6.3H30.41V9.24H34.64C34.45 10.24 33.87 11.08 33.01 11.66V13.68H35.63C37.16 12.27 37.94 10.2 37.94 7.74Z" fill="#4285F4"/>
              <path d="M30.41 15.39C32.48 15.39 34.22 14.7 35.63 13.68L33.01 11.66C32.28 12.15 31.42 12.45 30.41 12.45C28.41 12.45 26.72 11.1 26.11 9.29H23.39V11.39C24.78 14.15 27.42 15.39 30.41 15.39Z" fill="#34A853"/>
              <path d="M26.11 9.29C25.95 8.81 25.86 8.3 25.86 7.77C25.86 7.24 25.95 6.73 26.11 6.25V4.15H23.39C22.82 5.28 22.5 6.49 22.5 7.77C22.5 9.05 22.82 10.26 23.39 11.39L26.11 9.29Z" fill="#FBBC05"/>
              <path d="M30.41 3.09C31.54 3.09 32.55 3.48 33.35 4.24L35.69 1.9C34.21 0.52 32.48 0 30.41 0C27.42 0 24.78 1.24 23.39 4.15L26.11 6.25C26.72 4.44 28.41 3.09 30.41 3.09Z" fill="#EA4335"/>
            </svg>
          </button>

          {/* PayPal 1-Click Button */}
          {isPaypalEnabled ? (
            <button
              type="button"
              onClick={() => onExpressClick('paypal')}
              className="h-12 px-4 bg-[#FFC439] hover:bg-[#F2BA36] active:scale-[0.99] text-slate-900 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs sm:col-span-2 lg:col-span-1 focus:outline-hidden focus:ring-2 focus:ring-[#FFC439]/50"
              title="الدفع السريع عبر PayPal"
              aria-label="PayPal"
            >
              <span className="text-xs font-semibold text-slate-800">ادفع بواسطة</span>
              <span className="text-sm font-black italic tracking-tight text-[#003087]">PayPal</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onExpressClick('apple_pay')}
              className="h-12 px-4 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs sm:col-span-2 lg:col-span-1 focus:outline-hidden"
            >
              <span>الدفع السريع بالبطاقة</span>
            </button>
          )}
        </div>
      </div>

      {/* Elegant Apple/Shopify Visual Divider */}
      <div className="relative flex items-center justify-center py-1">
        <div className="grow border-t border-slate-200" />
        <span className="shrink-0 px-4 text-xs font-medium text-slate-400 bg-transparent select-none">
          أو إتمام الطلب بالبيانات أدناه
        </span>
        <div className="grow border-t border-slate-200" />
      </div>
    </div>
  );
};

