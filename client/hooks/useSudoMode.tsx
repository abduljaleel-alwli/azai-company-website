import React, { useState, useCallback, useRef, useEffect } from 'react';
import { fetchApi } from '../services/api';
import { useUi } from '../context/UiContext';
import { ShieldAlert, ShieldCheck, Loader2, X, Eye, EyeOff, Lock, AlertTriangle, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Portal } from '../components/Portal';

function canonicalJsonStringify(value: any): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => (item === undefined ? 'null' : canonicalJsonStringify(item))).join(',') + ']';
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJsonStringify(value[k])).join(',') + '}';
}

interface SudoModalDialogProps {
  isOpen: boolean;
  isVerifying: boolean;
  onVerifySubmit: (password: string) => Promise<void>;
  onCancel: () => void;
  payload?: any;
}

const SudoModalDialog: React.FC<SudoModalDialogProps> = React.memo(({
  isOpen,
  isVerifying,
  onVerifySubmit,
  onCancel,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutTime, setLockoutTime] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset state on open/close
  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setShowPassword(false);
      setLocalError(null);
      
      const focusTimer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(focusTimer);
    } else {
      // Clear sensitive memory immediately when modal closes
      setPassword('');
      setShowPassword(false);
      setLocalError(null);
    }
  }, [isOpen]);

  // Handle countdown timer for rate limiting on repeated failures
  useEffect(() => {
    if (lockoutTime <= 0) return;
    const interval = setInterval(() => {
      setLockoutTime((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutTime]);

  // Escape key listener for keyboard safety
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isVerifying) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isVerifying, onCancel]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutTime > 0 || isVerifying) return;

    if (!password) {
      setLocalError('يرجى إدخال كلمة المرور لتأكيد الهوية');
      inputRef.current?.focus();
      return;
    }

    setLocalError(null);
    const submittedPassword = password;
    // Scrub password state immediately on submit attempt
    setPassword('');

    try {
      await onVerifySubmit(submittedPassword);
      setFailedAttempts(0);
    } catch (err: any) {
      const newAttempts = failedAttempts + 1;
      setFailedAttempts(newAttempts);
      const errMsg = err?.message || 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.';
      
      if (newAttempts >= 3) {
        setLockoutTime(15); // 15s cooldown after 3 failed attempts
        setLocalError('تم إدخال كلمة المرور بشكل خاطئ 3 مرات. تم تعليق المحاولات لمدة 15 ثانية لدواعي الأمان.');
      } else {
        setLocalError(errMsg);
      }

      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <div className="relative z-[999999]" dir="rtl">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[999998] bg-slate-950/70 backdrop-blur-xs"
              onClick={!isVerifying ? onCancel : undefined}
            />

            {/* Modal Container */}
            <div className="fixed inset-0 z-[999999] overflow-y-auto p-4 sm:p-6 flex items-center justify-center pointer-events-none">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden pointer-events-auto"
                dir="rtl"
              >
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-gradient-to-r from-rose-50/50 via-slate-50/50 to-white flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0 shadow-2xs">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-slate-900 text-base">مصادقة أمنية (Sudo Mode)</h3>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-700 rounded-md border border-rose-200/60">
                        Strict
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      تأكيد هوية المشرف الفائق قبل تنفيذ العمليات الحساسة
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isVerifying}
                  className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-100/80 hover:bg-slate-200 rounded-lg p-2 cursor-pointer disabled:opacity-50"
                  aria-label="إغلاق النافذة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
                {/* Notice Banner */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 flex items-start gap-3">
                  <KeyRound className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-600 font-medium leading-relaxed">
                    هذا الإجراء محمي بنظام الأمان الصارم. يرجى إدخال كلمة مرور الحساب للمتابعة.
                  </div>
                </div>

                {/* Error Banner */}
                {localError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-rose-50 border border-rose-200/80 rounded-xl p-3.5 text-xs font-semibold text-rose-700 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{localError}</span>
                  </motion.div>
                )}

                {/* Password Input Field */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-800">
                      كلمة مرور المشرف
                    </label>
                    {lockoutTime > 0 && (
                      <span className="text-[11px] font-bold text-amber-600">
                        انتظر {lockoutTime} ثانية
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <div className="absolute inset-y-0 right-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>

                    <input
                      ref={inputRef}
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      disabled={isVerifying || lockoutTime > 0}
                      autoComplete="current-password"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="off"
                      placeholder="أدخل كلمة المرور الحالية..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-10 py-3 text-sm font-semibold text-slate-900 focus:bg-white focus:border-rose-600 focus:ring-4 focus:ring-rose-600/10 outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                      className="absolute inset-y-0 left-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onCancel}
                    disabled={isVerifying}
                    className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200/80 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    إلغاء الأمر
                  </button>

                  <button
                    type="submit"
                    disabled={isVerifying || !password.trim() || lockoutTime > 0}
                    className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري التحقق...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>تأكيد الإجراء</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  </Portal>
);
});

SudoModalDialog.displayName = 'SudoModalDialog';

export const useSudoMode = () => {
  const { toast } = useUi();
  const [isOpen, setIsOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    payload: any;
    resolve: (token: string) => void;
    reject: (error: any) => void;
  } | null>(null);

  const pendingActionRef = useRef(pendingAction);
  pendingActionRef.current = pendingAction;

  const requireSudo = useCallback((payload: any): Promise<string> => {
    return new Promise((resolve, reject) => {
      setPendingAction({ payload, resolve, reject });
      setIsOpen(true);
    });
  }, []);

  const handleCancel = useCallback(() => {
    setIsOpen(false);
    if (pendingActionRef.current) {
      pendingActionRef.current.reject(new Error('Sudo verification cancelled'));
      setPendingAction(null);
    }
  }, []);

  const handleVerifySubmit = useCallback(async (password: string) => {
    const currentAction = pendingActionRef.current;
    if (!currentAction) throw new Error('لا يوجد إجراء معلق للتحقق');

    setIsVerifying(true);
    try {
      const response = await fetchApi('/admin/sudo/verify', {
        method: 'POST',
        body: JSON.stringify({
          password,
          payloadString: canonicalJsonStringify(currentAction.payload || {})
        })
      });

      if (response.sudoToken) {
        setIsOpen(false);
        currentAction.resolve(response.sudoToken);
        setPendingAction(null);
        toast('تم المصادقة بنجاح', 'success');
      } else {
        throw new Error('رمز المصادقة غير متوفر');
      }
    } catch (error: any) {
      throw error;
    } finally {
      setIsVerifying(false);
    }
  }, [toast]);

  const modalPropsRef = useRef({
    isOpen,
    isVerifying,
    onVerifySubmit: handleVerifySubmit,
    onCancel: handleCancel,
    payload: pendingAction?.payload
  });

  modalPropsRef.current = {
    isOpen,
    isVerifying,
    onVerifySubmit: handleVerifySubmit,
    onCancel: handleCancel,
    payload: pendingAction?.payload
  };

  const SudoModal = useRef<React.FC>(() => {
    const props = modalPropsRef.current;
    return (
      <SudoModalDialog
        isOpen={props.isOpen}
        isVerifying={props.isVerifying}
        onVerifySubmit={props.onVerifySubmit}
        onCancel={props.onCancel}
        payload={props.payload}
      />
    );
  }).current;

  return { requireSudo, SudoModal };
};

