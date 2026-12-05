import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, CheckCircle, Info } from 'lucide-react';
import { Portal } from '../components/Portal';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface UiContextType {
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  confirm: (options: string | ConfirmOptions) => Promise<boolean>;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
}

const UiContext = createContext<UiContextType | undefined>(undefined);

export function useUi() {
  const context = useContext(UiContext);
  if (!context) throw new Error('useUi must be used within UiProvider');
  return context;
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}-${Math.random().toString(36).substring(2, 9)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const confirm = useCallback((options: string | ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({
        isOpen: true,
        options: typeof options === 'string' ? { message: options } : options,
        resolve,
      });
    });
  }, []);

  const handleConfirmClose = (result: boolean) => {
    if (confirmState) {
      confirmState.resolve(result);
      setConfirmState(null);
    }
  };

  const isAdmin = typeof window !== 'undefined' && window.location.pathname.includes('/admin');

  return (
    <UiContext.Provider value={{ toast, showToast: toast, confirm, isCartOpen, openCart, closeCart }}>
      {children}
      <div className="fixed bottom-4 left-4 sm:left-auto sm:right-4 z-[9999999] flex flex-col space-y-2 pointer-events-none" dir="rtl">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              layout
              key={t.id}
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              className={`flex items-center space-x-3 space-x-reverse min-w-[280px] p-4 rounded-xl border-r-4 shadow-2xl pointer-events-auto ${
                isAdmin 
                  ? 'bg-white border-slate-200 text-slate-800 border-r-emerald-500'
                  : 'bg-white text-slate-900 border-r-brand-glow ' + (t.type === 'error' ? 'border-red-500' : t.type === 'success' ? 'border-green-500' : 'border-blue-500')
              }`}
            >
              {t.type === 'error' && <AlertCircle className={`w-6 h-6 shrink-0 ${isAdmin ? 'text-red-500' : 'text-red-500'}`} />}
              {t.type === 'success' && <CheckCircle className={`w-6 h-6 shrink-0 ${isAdmin ? 'text-emerald-500' : 'text-green-500'}`} />}
              {t.type === 'info' && <Info className={`w-6 h-6 shrink-0 ${isAdmin ? 'text-blue-500' : 'text-blue-500'}`} />}
              <p className="text-sm font-medium break-words w-full">{t.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <Portal>
        <AnimatePresence>
          {confirmState?.isOpen && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto" dir="rtl">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className={`rounded-2xl shadow-2xl w-full max-w-md overflow-y-auto max-h-[90vh] ${
                  isAdmin 
                    ? 'bg-white border border-slate-200/80 text-slate-800' 
                    : 'bg-white border border-slate-200 text-slate-900'
                }`}
              >
                <div className="p-6">
                  <h3 className={`text-xl font-black mb-3 ${isAdmin ? 'text-slate-900' : 'text-slate-900'}`}>
                    {confirmState.options.title || 'تأكيد الإجراء'}
                  </h3>
                  <p className={`text-base leading-relaxed font-semibold ${isAdmin ? 'text-slate-600' : 'text-slate-500'}`}>
                    {confirmState.options.message}
                  </p>
                </div>
                <div className={`flex px-6 py-4 space-x-3 space-x-reverse justify-end border-t ${
                  isAdmin 
                    ? 'bg-slate-50 border-slate-200/60' 
                    : 'bg-white border-slate-200'
                }`}>
                  <button
                    onClick={() => handleConfirmClose(false)}
                    className={`px-5 py-2.5 rounded-xl font-bold transition text-sm cursor-pointer ${
                      isAdmin 
                        ? 'border border-slate-200 hover:bg-slate-100 text-slate-600' 
                        : 'border border-slate-300 hover:bg-slate-200 text-slate-900'
                    }`}
                  >
                    {confirmState.options.cancelLabel || 'إلغاء'}
                  </button>
                  <button
                    onClick={() => handleConfirmClose(true)}
                    className={`px-5 py-2.5 rounded-xl font-bold transition text-sm cursor-pointer ${
                      isAdmin 
                        ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-200' 
                        : 'bg-brand-accent hover:bg-brand-accent text-black'
                    }`}
                  >
                    {confirmState.options.confirmLabel || 'تأكيد'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>
    </UiContext.Provider>
  );
}
