import React, { useState, useMemo } from 'react';
import { useStore } from '@client/context/StoreContext';

export interface PaymentMethodsBadgesProps {
  className?: string;
  enableCod?: boolean;
}

export const PaymentMethodsBadges: React.FC<PaymentMethodsBadgesProps> = ({ 
  className = '',
  enableCod: propEnableCod,
}) => {
  const { settings } = useStore();
  const [logoError, setLogoError] = useState(false);

  // Determine if COD is active conditionally based on enableCod value without extra DB queries
  const isCodActive = useMemo(() => {
    // 1. If explicitly passed as a prop, respect it directly
    if (propEnableCod !== undefined) {
      return Boolean(propEnableCod);
    }
    // 2. If settings.enableCod is explicitly false, do not show COD
    if (settings?.enableCod === false || (settings?.enableCod as any) === 'false' || (settings?.enableCod as any) === 0) {
      return false;
    }
    // 3. Only active if enableCod is truthy
    return Boolean(settings?.enableCod);
  }, [propEnableCod, settings?.enableCod]);

  return (
    <div className={`flex items-center flex-wrap gap-1.5 sm:gap-2 w-full ${className}`} dir="ltr">
      {/* 1. Mada Logo (مدى) */}
      <div 
        className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-white rounded-md border border-white/15 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="مدى - Mada"
      >
        <svg className="h-3.5 sm:h-4 w-auto" viewBox="0 0 100 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12.5 7.5C9.5 7.5 7 9.8 7 12.8V24H12V13C12 11.5 13 10.5 14.5 10.5C16 10.5 17 11.5 17 13V24H22V13C22 9.8 19.5 7.5 16.5 7.5C15 7.5 13.5 8.2 12.5 9.4C11.5 8.2 10 7.5 8.5 7.5H12.5Z" fill="#00A3E0"/>
          <path d="M28 7.5C24.7 7.5 22 10.2 22 13.5V24H27V14C27 12.3 28.3 11 30 11C31.7 11 33 12.3 33 14V24H38V13.5C38 10.2 35.3 7.5 32 7.5H28Z" fill="#77B829"/>
          <path d="M47 8H42V24H47C51.4 24 55 20.4 55 16C55 11.6 51.4 8 47 8ZM47 19.5H47V12.5C49 12.5 50.5 14 50.5 16C50.5 18 49 19.5 47 19.5Z" fill="#00A3E0"/>
          <path d="M68 7.5C64.7 7.5 62 10.2 62 13.5V24H67V14C67 12.3 68.3 11 70 11C71.7 11 73 12.3 73 14V24H78V13.5C78 10.2 75.3 7.5 72 7.5H68Z" fill="#77B829"/>
          <circle cx="88" cy="16" r="3.5" fill="#77B829" />
          <circle cx="94" cy="16" r="3.5" fill="#00A3E0" />
        </svg>
      </div>

      {/* 2. Visa Logo */}
      <div 
        className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-white rounded-md border border-white/15 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="Visa"
      >
        <svg className="h-3 sm:h-3.5 w-auto" viewBox="0 0 64 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M25.3 1.5L18.4 18.2H13.6L8.3 5C7.9 3.5 7.6 3 6.4 2.3C4.4 1.2 2.1 0.3 0 0V0.5C4 1.4 8.6 3.1 11.2 6.5L16.2 18.2H21.2L29 1.5H25.3Z" fill="#1434CB"/>
          <path d="M35.6 12.5C35.6 9.8 31.8 9.6 31.8 7.7C31.8 7 32.5 6.2 34 6C34.7 5.9 36.8 5.8 39 6.8L39.8 2.7C38.7 2.3 37.3 2 35.6 2C31.1 2 27.9 4.4 27.9 7.8C27.9 10.3 30.1 11.7 31.8 12.5C33.5 13.3 34.1 13.8 34.1 14.6C34.1 15.8 32.7 16.3 31.4 16.3C29.7 16.3 28.1 15.8 26.6 15.1L25.8 19.3C27.4 20 29.5 20.3 31.6 20.3C36.4 20.3 39.6 17.9 39.6 14.3C39.6 12.5 35.6 12.5 35.6 12.5Z" fill="#1434CB"/>
          <path d="M47.1 1.5H43.3C42.2 1.5 41.3 1.8 40.8 3L34.9 18.2H39.8L40.8 15.4H46.8L47.4 18.2H51.7L47.1 1.5ZM42.1 11.8L44.5 5.3L45.9 11.8H42.1Z" fill="#1434CB"/>
          <path d="M57.6 1.5L53.9 18.2H58.6L62.3 1.5H57.6Z" fill="#1434CB"/>
        </svg>
      </div>

      {/* 3. Mastercard Logo */}
      <div 
        className="h-6.5 sm:h-7 px-1.5 sm:px-2 bg-white rounded-md border border-white/15 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="Mastercard"
      >
        <svg className="h-3.5 sm:h-4 w-auto" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="11" fill="#EB001B"/>
          <circle cx="26" cy="12" r="11" fill="#F79E1B"/>
          <path d="M19 4.3C21.4 6.2 23 9.2 23 12.5C23 15.8 21.4 18.8 19 20.7C16.6 18.8 15 15.8 15 12.5C15 9.2 16.6 6.2 19 4.3Z" fill="#FF5F00"/>
        </svg>
      </div>

      {/* 4. Apple Pay Logo */}
      <div 
        className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-black text-white rounded-md border border-white/20 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="Apple Pay"
      >
        <svg className="h-3 sm:h-3.5 w-auto" viewBox="0 0 48 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          {/* Apple Logo */}
          <path d="M8.2 6.5C7.7 7.2 6.9 7.7 6.1 7.6C6 6.7 6.4 5.9 6.9 5.3C7.4 4.7 8.3 4.2 9.1 4.2C9.2 5.1 8.7 5.9 8.2 6.5ZM9.1 7.8C7.9 7.7 6.8 8.5 6.2 8.5C5.6 8.5 4.7 7.8 3.8 7.8C2.5 7.8 1.3 8.6 0.7 9.7C-0.6 12 0.3 15.4 1.6 17.2C2.2 18.1 2.9 19.1 3.9 19C4.8 18.9 5.2 18.4 6.3 18.4C7.4 18.4 7.7 19 8.7 19C9.7 19 10.4 18.1 11 17.2C11.7 16.2 12 15.2 12 15.1C11.9 15.1 10.1 14.4 10.1 12.4C10.1 10.7 11.5 9.9 11.6 9.8C10.8 8.6 9.5 8 9.1 7.8Z" />
          {/* Pay Text */}
          <path d="M17.5 4.5H21.5C23.6 4.5 25 5.8 25 7.8C25 9.8 23.6 11.1 21.5 11.1H19.5V15.5H17.5V4.5ZM21.4 9.4C22.6 9.4 23.3 8.7 23.3 7.8C23.3 6.9 22.6 6.2 21.4 6.2H19.5V9.4H21.4Z" />
          <path d="M26.2 12.2C26.2 10.2 27.6 9.1 29.8 9C31.5 8.9 32.5 9.6 32.9 10.1V9.2H34.7V15.5H33V14.6C32.5 15.1 31.5 15.7 29.8 15.6C27.6 15.5 26.2 14.2 26.2 12.2ZM33 11.8C33 11.1 32.4 10.5 31.4 10.5C30.4 10.5 29.8 11.1 29.8 12.1C29.8 13.1 30.4 13.7 31.4 13.7C32.4 13.7 33 13.1 33 12.4V11.8Z" />
          <path d="M36.4 9.2H38.3L40.9 15.4L43.5 9.2H45.4L41.9 17.5L40 21.6H38.1L39.7 18L36.4 9.2Z" />
        </svg>
      </div>

      {/* 5. Google Pay Logo (قوقل باي) */}
      <div 
        className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-white rounded-md border border-white/15 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="Google Pay"
      >
        <svg className="h-3 sm:h-3.5 w-auto" viewBox="0 0 45 17" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Google G Symbol */}
          <path d="M15.3 9.2c0-.6-.05-1.1-.15-1.6H8v3.1h4.1c-.2 1-.7 1.8-1.5 2.4v2h2.5c1.5-1.4 2.3-3.4 2.3-5.9z" fill="#4285F4"/>
          <path d="M8 16.6c2.3 0 4.2-.8 5.6-2.1l-2.5-2c-.8.5-1.8.8-3.1.8-2.4 0-4.3-1.6-5-3.8H.4v2.1c1.4 2.9 4.4 5 7.6 5z" fill="#34A853"/>
          <path d="M3 9.5c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V3.4H.4C-.2 4.6-.5 5.9-.5 7.5s.3 2.9.9 4.1l2.6-2.1z" fill="#FBBC04"/>
          <path d="M8 3.4c1.3 0 2.4.4 3.3 1.3l2.5-2.5C12.2 1 10.3 0 8 0 4.8 0 1.8 2.1.4 5l2.6 2.1C3.7 5 5.6 3.4 8 3.4z" fill="#EA4335"/>
          {/* Pay Text */}
          <path d="M21 3.2h3.8c1.1 0 1.9.3 2.5.9.6.6.9 1.4.9 2.3 0 .9-.3 1.7-.9 2.3-.6.6-1.4.9-2.5.9h-1.8v4.5H21V3.2zm2 4.6h1.8c.5 0 .9-.1 1.2-.4.3-.3.5-.7.5-1.2 0-.5-.2-.9-.5-1.2-.3-.3-.7-.4-1.2-.4H23v3.2z" fill="#3C4043"/>
          <path d="M29.5 9.7c0-.9.3-1.6.8-2.2.5-.6 1.2-.9 2.1-.9.8 0 1.5.3 2 .8v-.7h1.9v6.5h-1.9v-.7c-.5.5-1.2.8-2 .8-.9 0-1.6-.3-2.1-.9-.5-.6-.8-1.3-.8-2.2zm1.9.1c0 .5.2.9.5 1.2.3.3.7.5 1.1.5s.9-.2 1.2-.5c.3-.3.4-.7.4-1.2 0-.5-.1-.9-.4-1.2-.3-.3-.7-.5-1.1-.5s-.8.2-1.1.5c-.4.3-.6.7-.6 1.2z" fill="#3C4043"/>
          <path d="M37.8 16.5l2.4-5.2-2.8-6.3h2.1l1.7 4.1 1.6-4.1h2.1l-5.1 11.5h-2z" fill="#3C4043"/>
        </svg>
      </div>

      {/* 6. PayPal Logo */}
      <div 
        className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-white rounded-md border border-white/15 shadow-sm flex items-center justify-center hover:border-[#fbd700]/50 transition-colors shrink-0"
        title="PayPal"
      >
        <svg className="h-3 sm:h-3.5 w-auto" viewBox="0 0 54 18" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5.5 2.5H11.5C14.5 2.5 16.5 4.5 16 7.5C15.3 11.5 12.5 13.5 9.5 13.5H7.2L6 19.5H2L5.5 2.5Z" fill="#003087"/>
          <path d="M8.5 5.5H14.5C17.5 5.5 19.5 7.5 19 10.5C18.3 14.5 15.5 16.5 12.5 16.5H10.2L9.4 20.5H5.8L8.5 5.5Z" fill="#0079C1"/>
          <path d="M9.5 13.5H7.2L6 19.5H9.4L10.2 16.5H12.5C15.5 16.5 18.3 14.5 19 10.5C19.5 7.5 17.5 5.5 14.5 5.5H10.8C10.2 5.5 9.7 5.9 9.6 6.5L8.5 13.5H9.5Z" fill="#00457C"/>
          <text x="23" y="14" fill="#003087" fontSize="12" fontWeight="bold" fontFamily="sans-serif">PayPal</text>
        </svg>
      </div>

      {/* 7. Cash On Delivery (الدفع عند الاستلام) - Conditional Branded Object */}
      {isCodActive && (
        <div 
          className="h-6.5 sm:h-7 px-2 sm:px-2.5 bg-white rounded-md border border-white/15 shadow-sm flex items-center gap-1.5 hover:border-[#fbd700]/50 transition-colors shrink-0 whitespace-nowrap"
          title="الدفع عند الاستلام - Cash On Delivery"
        >
          {/* Brand Object Emblem: Store Logo or Official Verified Brand Seal */}
          {settings?.logo && !logoError ? (
            <div className="h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-full overflow-hidden flex items-center justify-center bg-stone-50 border border-stone-200/80 shrink-0">
              <img 
                src={settings.logo} 
                alt={settings.siteName || "Brand"} 
                className="h-full w-full object-contain"
                onError={() => setLogoError(true)}
              />
            </div>
          ) : (
            <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0">
              <svg className="w-2 sm:w-2.5 h-2 sm:h-2.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-1 15.41l-3.71-3.7 1.41-1.42L11 13.58l6.29-6.3 1.42 1.42L11 16.41z" />
              </svg>
            </div>
          )}

          {/* Luxury Banknote & Cash Icon */}
          <svg className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect width="20" height="13" x="2" y="5.5" rx="2" fill="#ECFDF5" fillOpacity="0.85" />
            <circle cx="12" cy="12" r="2.5" fill="#10B981" fillOpacity="0.25" />
            <path d="M6 12h.01M18 12h.01" />
          </svg>

          {/* Crisp Branded Label */}
          <span className="text-[9px] sm:text-[10px] font-black text-slate-800 tracking-tight select-none">
            COD
          </span>
        </div>
      )}
    </div>
  );
};
