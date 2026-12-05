import React, { useEffect, useRef, forwardRef } from 'react';
import intlTelInput from 'intl-tel-input/intlTelInputWithUtils';
import 'intl-tel-input/styles';

interface PhoneInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value?: string;
  onChange?: (value: string) => void;
  error?: boolean;
  country?: string;
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ value, onChange, error, country = 'ps', className, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const itiRef = useRef<any>(null);

    const setRef = (node: HTMLInputElement) => {
      inputRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    useEffect(() => {
      const inputEl = inputRef.current;
      if (!inputEl) return;

      const initial = (country || 'ps').toLowerCase();
      itiRef.current = intlTelInput(inputEl, {
        initialCountry: (initial as any) || 'ps',
        countryOrder: ['ps', 'jo', 'eg', 'sa', 'ae', 'kw', 'qa', 'bh', 'om'] as any,
        formatAsYouType: true,
        separateDialCode: true,
        strictMode: true,
      });

      if (value) {
        itiRef.current.setNumber(value);
      }

      const handleChange = () => {
        if (itiRef.current && onChange) {
          // Get the full E.164 number
          const fullNumber = itiRef.current.getNumber();
          onChange(fullNumber);
        }
      };

      inputEl.addEventListener('countrychange', handleChange);
      inputEl.addEventListener('input', handleChange);
      inputEl.addEventListener('blur', handleChange);

      return () => {
        inputEl.removeEventListener('countrychange', handleChange);
        inputEl.removeEventListener('input', handleChange);
        inputEl.removeEventListener('blur', handleChange);
        itiRef.current?.destroy();
        itiRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (itiRef.current && country) {
        try {
          itiRef.current.setCountry(country.toLowerCase());
        } catch (e) {}
      }
    }, [country]);

    useEffect(() => {
      if (itiRef.current && value !== undefined && value !== itiRef.current.getNumber()) {
        itiRef.current.setNumber(value);
      }
    }, [value]);

    return (
      <div className="w-full flex-grow phone-input-container" dir="ltr">
        <input
          ref={setRef}
          type="tel"
          className={`w-full bg-white border rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all font-medium placeholder:text-slate-400 text-left !pl-[85px] ${
            error
              ? 'border-rose-300 bg-rose-50/20 focus:ring-1 focus:ring-rose-200'
              : 'border-slate-200 focus:border-slate-900 focus:ring-1 focus:ring-slate-900/10 text-slate-900'
          } ${className || ''}`}
          {...props}
        />
      </div>
    );
  }
);

PhoneInput.displayName = 'PhoneInput';
