import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  CreditCard, 
  AlertCircle, 
  Loader2, 
  RefreshCw,
  Zap,
  CheckCircle2,
  Sparkles,
  Info,
  Calendar,
  User,
  Copy,
  Check
} from 'lucide-react';

export interface InlineCyberSourceCardProps {
  orderId?: string | null;
  items?: any[];
  couponCode?: string;
  total: number;
  payerData?: any;
  guestToken?: string | null;
  onSuccess: (result: any) => void;
  onError: (errorMessage: string) => void;
  onReadyChange?: (isReady: boolean) => void;
  onTransientTokenReady?: (tokenData: { transientToken: string; jti?: string; paymentResult?: any }) => Promise<void> | void;
  isProcessing?: boolean;
  onRequestCreateOrder?: () => Promise<string | null>;
  isPreparingOrder?: boolean;
  missingRequirementsMessage?: string | null;
}

// Machine-readable reason codes dictionary translated from CyberSource Unified Checkout & Flex Guides
const CYBERSOURCE_ERROR_TRANSLATIONS: Record<string, string> = {
  // Initialization Reasons
  CAPTURE_CONTEXT_EXPIRED: 'انتهت صلاحية جلسة الدفع، يرجى إعادة المحاولة لتجديد الاتصال.',
  CAPTURE_CONTEXT_INVALID: 'بيانات جلسة الدفع غير صالحة، يرجى إعادة المحاولة.',
  UNUSED_TARGET_ORIGINS: 'نطاق المتجر غير مهيأ في خدمة الدفع البنكي.',
  INVALID_APIKEY: 'خدمة الدفع البنكي غير مهيأة بشكل صحيح.',
  // Mount Reasons
  CHECKOUT_ALREADY_MOUNTED: 'واجهة الدفع قيد التشغيل بالفعل.',
  MOUNT_CONTAINER_SELECTOR: 'تعذر العثور على عنصر العرض المخصص لواجهة الدفع.',
  MOUNT_ERROR: 'حدث خطأ أثناء تحميل واجهة الدفع الآمنة.',
  MOUNT_INVALID_CONTAINER: 'تعذر تحميل واجهة الدفع بشكل صحيح.',
  MOUNT_PAYMENT_TIMEOUT: 'استغرقت خدمة الدفع وقتاً أطول من المتوقع أثناء التحميل.',
  MOUNT_PAYMENT_UNAVAILABLE: 'لا تتوفر وسائل دفع إلكترونية متوافقة مع هذا المتصفح/الجهاز حالياً.',
  MOUNT_TOKEN_TIMEOUT: 'انتهت مهلة إتمام المعاملة بأمان.',
  MOUNT_TOKEN_XHR_ERROR: 'حدث انقطاع في الاتصال بالإنترنت أثناء تأكيد المعاملة.',
  // Flex Microform Reasons
  CREATE_TOKEN_VALIDATION_FIELDS: 'بيانات البطاقة المدخلة غير صحيحة أو غير مكتملة (يرجى مراجعة رقم البطاقة وتاريخ الانتهاء ورمز الأمان).',
  CREATE_TOKEN_VALIDATION_PARAMS: 'تاريخ انتهاء صلاحية البطاقة غير صالح.',
  CREATE_TOKEN_NO_FIELDS: 'يرجى إدخال رقم البطاقة ورمز الأمان أولاً.',
  // Complete / Transaction Reasons
  COMPLETE_AUTHENTICATION_CANCELED: 'تم إلغاء التحقق البنكي من قبل العميل.',
  COMPLETE_AUTHENTICATION_FAILED: 'فشلت عملية التحقق البنكي الآمن.',
  COMPLETE_ERROR: 'حدث خطأ أثناء معالجة تفويض الدفع.',
  COMPLETE_IN_PROGRESS: 'عملية الدفع قيد التنفيذ بالفعل، يرجى الانتظار.',
  COMPLETE_NOT_ALLOWED: 'غير مسموح بإكمال هذه المعاملة يدوياً.',
  COMPLETE_TRANSACTION_CANCELLED: 'تم إلغاء المعاملة من قبل حامل البطاقة.',
  COMPLETE_TRANSACTION_FAILED: 'تم رفض المعاملة من قِبل البنك المصدر للبطاقة.',
  COMPLETE_VALIDATION_ERROR: 'بيانات الدفع المدخلة غير مكتملة أو تحتوي على أخطاء.',
  // Specific Wallet / SDK
  CLICK_TO_PAY_SDK_LOAD_ERROR: 'تعذر تحميل وسيلة الدفع السريع.',
  GOOGLEPAY_CHECKOUT_ERROR: 'حدث خطأ أثناء معالجة الدفع عبر Google Pay.',
  LAUNCH_SRC_CHECKOUT_ERROR: 'فشل تشغيل نافذة الدفع السريع.',
  TOKENIZATION_ERROR: 'تعذر تأكيد بيانات البطاقة البنكية.'
};

export const InlineCyberSourceCard: React.FC<InlineCyberSourceCardProps> = ({
  orderId,
  items,
  couponCode,
  total,
  payerData,
  guestToken,
  onSuccess,
  onError,
  onReadyChange,
  onTransientTokenReady,
  isProcessing = false,
  onRequestCreateOrder,
  isPreparingOrder = false,
  missingRequirementsMessage = null,
}) => {
  const [initLoading, setInitLoading] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [captureContext, setCaptureContext] = useState<string | null>(null);
  const [sessionMethod, setSessionMethod] = useState<'MICROFORM' | 'UNIFIED_CHECKOUT'>('UNIFIED_CHECKOUT');
  const [sdkLoaded, setSdkLoaded] = useState<boolean>(false);
  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [availablePaymentMethods, setAvailablePaymentMethods] = useState<string[]>([]);
  const [gatewayMode, setGatewayMode] = useState<'test' | 'live'>('test');

  const payerDataRef = useRef(payerData);
  payerDataRef.current = payerData;
  const guestTokenRef = useRef(guestToken);
  guestTokenRef.current = guestToken;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onReadyChangeRef = useRef(onReadyChange);
  onReadyChangeRef.current = onReadyChange;
  const onTransientTokenReadyRef = useRef(onTransientTokenReady);
  onTransientTokenReadyRef.current = onTransientTokenReady;

  // Stable session signature to prevent duplicate requests
  const sessionSignature = useMemo(() => {
    if (orderId) return `order:${orderId}`;
    const serializedItems = (items || [])
      .map((item: any) => `${item.id || item.productId || item.courseId}:${item.quantity || 1}:${item.price || 0}`)
      .sort()
      .join('|');
    return `transient:${serializedItems}:${couponCode || ''}:${Number(total || 0).toFixed(2)}`;
  }, [orderId, items, couponCode, total]);

  // Microform State
  const [cardholderName, setCardholderName] = useState<string>(payerData?.name || '');
  const [expMonth, setExpMonth] = useState<string>('12');
  const [expYear, setExpYear] = useState<string>('2028');
  const [microformReady, setMicroformReady] = useState<boolean>(false);
  const [detectedCardType, setDetectedCardType] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'card' | 'cvv' | null>(null);
  const [isPaymentScreenInjected, setIsPaymentScreenInjected] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef<boolean>(false);
  const lastSessionSignatureRef = useRef<string | null>(null);
  const isFetchingRef = useRef<boolean>(false);
  const clientRef = useRef<any>(null);
  const checkoutRef = useRef<any>(null);
  const microformRef = useRef<any>(null);
  const screenObserverRef = useRef<MutationObserver | null>(null);

  /**
   * Helper to translate structured CyberSource SDK errors to Arabic
   */
  const getErrorMessage = (err: any): string => {
    if (!err) return 'حدث خطأ غير متوقع أثناء معالجة الدفع.';
    const reason = err.reason || err.code;
    if (reason && CYBERSOURCE_ERROR_TRANSLATIONS[reason]) {
      return CYBERSOURCE_ERROR_TRANSLATIONS[reason];
    }
    if (err.details && Array.isArray(err.details) && err.details.length > 0) {
      return err.details.map((d: any) => d.message || d.location).join(', ');
    }
    return err.message || err.error || 'حدث خطأ أثناء معالجة عملية الدفع. يرجى المحاولة مرة أخرى.';
  };

  /**
   * Cleans up any existing CyberSource SDK instances
   */
  const cleanupSdkInstances = useCallback(() => {
    try {
      if (checkoutRef.current) {
        if (typeof checkoutRef.current.unmount === 'function') {
          checkoutRef.current.unmount();
        }
        if (typeof checkoutRef.current.destroy === 'function') {
          checkoutRef.current.destroy();
        }
        if (typeof checkoutRef.current.teardown === 'function') {
          checkoutRef.current.teardown();
        }
        if (typeof checkoutRef.current.dispose === 'function') {
          checkoutRef.current.dispose();
        }
        checkoutRef.current = null;
      }
      if (clientRef.current) {
        if (typeof clientRef.current.destroy === 'function') {
          clientRef.current.destroy();
        }
        if (typeof clientRef.current.dispose === 'function') {
          clientRef.current.dispose();
        }
        clientRef.current = null;
      }
      microformRef.current = null;
      if (screenObserverRef.current) {
        screenObserverRef.current.disconnect();
        screenObserverRef.current = null;
      }
    } catch (e) {
      console.warn('[CyberSource Cleanup Notice]:', e);
    }
  }, []);

  // 1. Fetch Session Capture Context from Backend (/api/payment/setup-transient-session or /api/payment/create-order)
  const initializeCaptureContext = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setInitLoading(true);
    setPaymentError(null);
    setStepUpUrl(null);
    setMicroformReady(false);
    setIsPaymentScreenInjected(false);
    onReadyChangeRef.current?.(false);
    cleanupSdkInstances();

    try {
      const token = guestToken || guestTokenRef.current || localStorage.getItem('token') || localStorage.getItem('guest_token');
      const origin = window.location.origin;
      let parentOrigin: string | undefined = undefined;
      try {
        if (window.parent && window.parent !== window && document.referrer) {
          const refOrigin = new URL(document.referrer).origin;
          if (refOrigin && refOrigin !== origin) {
            parentOrigin = refOrigin;
          }
        }
      } catch (e) {
        // cross-origin referrer check
      }

      const endpoint = orderId ? '/api/payment/create-order' : '/api/payment/setup-transient-session';
      const requestPayload = orderId
        ? {
            orderId,
            gateway: 'CYBERSOURCE',
            payerData: {
              ...payerDataRef.current,
              origin,
              parentOrigin
            }
          }
        : {
            items,
            couponCode,
            amount: total,
            currency: 'ILS',
            payerData: {
              ...payerDataRef.current,
              origin,
              parentOrigin
            }
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': 'Bearer ' + token } : {})
        },
        body: JSON.stringify(requestPayload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل تهيئة سياق الدفع الموحد لدى البنك العربي.');
      }

      if (!data.captureContext) {
        throw new Error('لم يتم استلام رمز سياق الدفع (Capture Context) من الخادم.');
      }

      if (data.mode) {
        setGatewayMode(data.mode);
      }

      setCaptureContext(data.captureContext);

      // Determine session method
      let method: 'MICROFORM' | 'UNIFIED_CHECKOUT' = data.method || 'UNIFIED_CHECKOUT';
      let sdkUrl = data.sdkUrl;
      let integrity = data.clientLibraryIntegrity;

      if (data.captureContext) {
        try {
          const parts = data.captureContext.split('.');
          if (parts.length >= 2) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (
              payload.ctx?.[0]?.type === 'gda-0.9.0' || 
              payload.ctx?.[0]?.data?.allowedPaymentTypes || 
              payload.ctx?.[0]?.data?.clientLibrary?.includes('UnifiedCheckout') ||
              payload.ctx?.[0]?.data?.clientLibrary?.includes('SecureAcceptance.js')
            ) {
              method = 'UNIFIED_CHECKOUT';
            } else if (payload.ctx?.[0]?.type === 'mf-2.0.0') {
              method = 'MICROFORM';
            } else {
              method = 'UNIFIED_CHECKOUT';
            }
            if (!sdkUrl) {
              sdkUrl = payload.ctx?.[0]?.data?.clientLibrary;
              integrity = payload.ctx?.[0]?.data?.clientLibraryIntegrity;
            }
          }
        } catch (e) {
          console.warn('Failed to parse captureContext JWT:', e);
        }
      }

      setSessionMethod(method);

      // Default URL fallback based on method - using latest official Unified Checkout v1 SDK
      const finalSdkUrl = sdkUrl || (method === 'UNIFIED_CHECKOUT'
        ? (data.mode === 'live'
            ? 'https://js.cybersource.com/up/v1/assets/UnifiedCheckout.js'
            : 'https://jstest.cybersource.com/up/v1/assets/UnifiedCheckout.js')
        : (data.mode === 'live' 
            ? 'https://flex.cybersource.com/microform/bundle/v2.0.2/flex-microform.min.js' 
            : 'https://testflex.cybersource.com/microform/bundle/v2.0.2/flex-microform.min.js'));

      await loadCyberSourceSdk(finalSdkUrl, integrity);
    } catch (err: any) {
      console.error('[CyberSource Init Error]:', err);
      lastSessionSignatureRef.current = null;
      const errMsg = getErrorMessage(err);
      setPaymentError(errMsg);
      onErrorRef.current?.(errMsg);
    } finally {
      isFetchingRef.current = false;
      setInitLoading(false);
    }
  }, [orderId, items, couponCode, total, guestToken, cleanupSdkInstances]);

  // 2. Dynamically Inject CyberSource JavaScript SDK (Unified Checkout v1 or Flex Microform v2)
  const loadCyberSourceSdk = (sdkUrl: string, integrity?: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if ((window as any).VAS?.UnifiedCheckout || (window as any).UnifiedCheckout || (window as any).Accept || (window as any).Flex) {
        setSdkLoaded(true);
        return resolve();
      }

      const existingScript = document.querySelector(`script[src="${sdkUrl}"]`);
      if (existingScript) {
        if ((window as any).VAS?.UnifiedCheckout || (window as any).UnifiedCheckout || (window as any).Accept || (window as any).Flex) {
          setSdkLoaded(true);
          return resolve();
        }
        existingScript.addEventListener('load', () => {
          setSdkLoaded(true);
          resolve();
        });
        existingScript.addEventListener('error', () => {
          reject(new Error('فشل تحميل نموذج الدفع الآمن. يرجى التأكد من اتصال الإنترنت.'));
        });
        return;
      }

      const script = document.createElement('script');
      script.src = sdkUrl;
      script.async = true;
      script.crossOrigin = 'anonymous';
      if (integrity) {
        script.integrity = integrity;
      }
      script.onload = () => {
        setSdkLoaded(true);
        resolve();
      };
      script.onerror = () => {
        if (script.integrity) {
          script.remove();
          const fallbackScript = document.createElement('script');
          fallbackScript.src = sdkUrl;
          fallbackScript.async = true;
          fallbackScript.crossOrigin = 'anonymous';
          fallbackScript.onload = () => {
            setSdkLoaded(true);
            resolve();
          };
          fallbackScript.onerror = () => {
            reject(new Error('فشل تحميل نموذج الدفع الآمن. يرجى التأكد من اتصال الإنترنت.'));
          };
          document.body.appendChild(fallbackScript);
          return;
        }
        reject(new Error('فشل تحميل نموذج الدفع الآمن. يرجى التأكد من اتصال الإنترنت.'));
      };
      document.body.appendChild(script);
    });
  };

  // 3. Mount CyberSource Flex Microform v2 (Official PCI-DSS SAQ A Hosted Fields)
  const mountFlexMicroform = async () => {
    if (!captureContext) return;

    try {
      cleanupSdkInstances();

      if (typeof (window as any).Flex !== 'function') {
        throw new Error('تعذر تحميل نموذج البطاقة الآمن.');
      }

      const flex = new (window as any).Flex(captureContext);
      const microform = flex.microform({
        styles: {
          'input': {
            'font-size': '14px',
            'font-family': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            'color': '#0f172a',
            'padding': '11px 14px',
            'background-color': '#ffffff'
          },
          ':focus': {
            'color': '#0f172a'
          },
          '::placeholder': {
            'color': '#94a3b8'
          },
          'valid': {
            'color': '#059669'
          },
          'invalid': {
            'color': '#e11d48'
          }
        }
      });

      microformRef.current = microform;

      const numberField = microform.createField('number', {
        placeholder: '•••• •••• •••• ••••',
        title: 'رقم البطاقة'
      });

      const securityCodeField = microform.createField('securityCode', {
        placeholder: '•••',
        maxLength: 4,
        title: 'رمز الأمان'
      });

      // Listen to card network changes
      if (typeof numberField.on === 'function') {
        numberField.on('change', (data: any) => {
          if (data?.card && Array.isArray(data.card) && data.card.length > 0) {
            setDetectedCardType(data.card[0].name || '');
          }
        });
      }

      // Check if target containers exist in DOM
      const numberContainer = document.getElementById('cybersource-microform-number');
      const cvvContainer = document.getElementById('cybersource-microform-cvv');

      if (!numberContainer || !cvvContainer) {
        // Wait a tick for React to render containers
        setTimeout(() => {
          try {
            numberField.load('#cybersource-microform-number');
            securityCodeField.load('#cybersource-microform-cvv');
            setMicroformReady(true);
            onReadyChange?.(true);
          } catch (e) {
            console.error('[Microform Load Delay Error]:', e);
          }
        }, 100);
      } else {
        numberField.load('#cybersource-microform-number');
        securityCodeField.load('#cybersource-microform-cvv');
        setMicroformReady(true);
        onReadyChange?.(true);
      }
    } catch (err: any) {
      console.error('[Flex Microform Mount Error]:', err);
      const msg = getErrorMessage(err);
      setPaymentError(msg);
      onError(msg);
    }
  };

  // 4. Submit Flex Microform Tokenization Request
  const handleMicroformSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!microformRef.current) {
      setPaymentError('واجهة إدخال البطاقة غير جاهزة بعد. يرجى الانتظار ثوانٍ معدودة.');
      return;
    }

    if (!expMonth || !expYear) {
      setPaymentError('يرجى تحديد شهر وسنة انتهاء صلاحية البطاقة.');
      return;
    }

    setIsSubmitting(true);
    setPaymentError(null);

    const formattedMonth = expMonth.padStart(2, '0');
    const formattedYear = expYear.length === 2 ? `20${expYear}` : expYear;

    const options = {
      expirationMonth: formattedMonth,
      expirationYear: formattedYear
    };

    microformRef.current.createToken(options, async (err: any, token: string) => {
      if (err) {
        console.error('[Flex Microform Create Token Error]:', err);
        const msg = getErrorMessage(err);
        setPaymentError(msg);
        onError(msg);
        setIsSubmitting(false);
        return;
      }

      console.log('[Flex Microform]: Transient Token successfully generated!');
      await captureOrderWithTransientToken(token, {
        cardholderName,
        expirationMonth: formattedMonth,
        expirationYear: formattedYear
      });
    });
  };

  // Helper to extract clean token JWT from CyberSource SDK response
  const extractToken = (result: any): string | null => {
    if (typeof result === 'string') {
      return result.trim().replace(/^["']|["']$/g, '');
    }
    if (result && typeof result === 'object') {
      return (
        result.transientTokenJwt ||
        result.transientToken ||
        result.token ||
        result.jti ||
        null
      );
    }
    return null;
  };

  // 5. Mount Unified Checkout (Latest Official CyberSource Unified Checkout SDK v1 Integration)
  const mountUnifiedCheckout = async () => {
    if (!captureContext) return;

    try {
      cleanupSdkInstances();

      // Check for Latest Unified Checkout SDK factory (VAS.UnifiedCheckout or UnifiedCheckout)
      const UnifiedCheckoutFactory = (window as any).VAS?.UnifiedCheckout || (window as any).UnifiedCheckout;
      const hasModernFactory = typeof UnifiedCheckoutFactory === 'function';
      const hasLegacyAccept = typeof (window as any).Accept === 'function';

      if (!hasModernFactory && !hasLegacyAccept) {
        throw new Error('تعذر تهيئة وسيلة الدفع الإلكتروني.');
      }

      const handleTokenResolution = async (transientTokenResult: any) => {
        console.log('[CyberSource Unified Checkout v1]: Payment tokenized successfully!', transientTokenResult);
        const cleanToken = extractToken(transientTokenResult);
        if (!cleanToken) {
          throw new Error('تعذر إكمال عملية الدفع بأمان. يرجى إعادة المحاولة.');
        }
        await captureOrderWithTransientToken(cleanToken, transientTokenResult);
      };

      const handleMountError = (err: any) => {
        console.error('[CyberSource Unified Checkout Mount/Error]:', err);
        const isUserCancelled = 
          err?.message?.includes('User cancelled') || 
          err?.reason === 'COMPLETE_TRANSACTION_CANCELLED' || 
          err?.reason === 'COMPLETE_AUTHENTICATION_CANCELED';

        if (!isUserCancelled) {
          const msg = getErrorMessage(err);
          setPaymentError(msg);
          onError(msg);
        }
      };

      if (hasModernFactory) {
        console.log('[CyberSource Unified Checkout v1]: Initializing VAS.UnifiedCheckout(captureContext)...');
        const client = await UnifiedCheckoutFactory(captureContext);
        clientRef.current = client;

        // Centralized Error Logging via Events (Developer Guide Page 234, 247)
        if (typeof client.on === 'function') {
          client.on('error', (err: any) => {
            console.error('[CyberSource Unified Checkout v1 Client Error Event]:', err);
            const msg = getErrorMessage(err);
            setPaymentError(msg);
            onError(msg);
          });
        }

        // Strategy 1: Dedicated Embedded Component API (createComponent)
        // Developer Guide Page 113, 124-128: Directly embeds card fields (PAN, Exp, CVV) into the page with NO sidebar!
        let componentInstance: any = null;
        if (typeof client.createComponent === 'function') {
          try {
            console.log('[CyberSource Unified Checkout v1]: Initializing createComponent("PANENTRY")...');
            componentInstance = client.createComponent('PANENTRY', { autoProcessing: false });
          } catch (e) {
            console.log('[CyberSource Unified Checkout v1]: PANENTRY component unavailable, trying CLICKTOPAY...', e);
            try {
              componentInstance = client.createComponent('CLICKTOPAY', { autoProcessing: false });
            } catch (errCtp) {
              console.warn('[CyberSource Unified Checkout v1]: Embedded components unavailable, using Embedded Checkout mode', errCtp);
              componentInstance = null;
            }
          }
        }

        if (componentInstance) {
          checkoutRef.current = componentInstance;
          onReadyChange?.(true);

          if (typeof componentInstance.on === 'function') {
            componentInstance.on('mounted', () => {
              console.log('[CyberSource Unified Checkout]: Embedded card form mounted directly in page.');
            });
            componentInstance.on('error', (err: any) => {
              handleMountError(err);
            });
          }

          const checkContainerAndMount = () => {
            const container = document.querySelector('#cybersource-embedded-card-container');
            if (!container) {
              setTimeout(checkContainerAndMount, 40);
              return;
            }

            console.log('[CyberSource Unified Checkout v1]: Mounting Component into #cybersource-embedded-card-container...');
            componentInstance.mount('#cybersource-embedded-card-container')
              .then(handleTokenResolution)
              .catch(handleMountError);
          };

          checkContainerAndMount();
          return;
        }

        // Strategy 2: Embedded Checkout Mode (createCheckout with both paymentSelection and paymentScreen containers)
        // Developer Guide Pages 24, 117, 145, 249-251:
        // By passing an object with both paymentSelection AND paymentScreen, CyberSource renders the card form INLINE inside paymentScreen, with ZERO sidebar popup!
        console.log('[CyberSource Unified Checkout v1]: Initializing createCheckout in strict Embedded Mode (No Sidebar)...');
        const checkout = await client.createCheckout({
          autoProcessing: false
        });
        checkoutRef.current = checkout;

        if (typeof checkout.on === 'function') {
          checkout.on('ready', (data: any) => {
            console.log('[CyberSource Checkout Ready]:', data);
          });
          checkout.on('paymentMethodSelected', (data: any) => {
            console.log('[CyberSource Payment Method Selected]:', data?.type);
          });
          checkout.on('error', (err: any) => {
            handleMountError(err);
          });
        }

        onReadyChange?.(true);

        const setupScreenObserver = (screenEl: Element) => {
          if (screenObserverRef.current) {
            screenObserverRef.current.disconnect();
          }

          const checkHasContent = () => {
            const hasChildren = screenEl.childElementCount > 0;
            const hasText = (screenEl.textContent || '').trim().length > 0;
            setIsPaymentScreenInjected(hasChildren || hasText);
          };

          checkHasContent();

          const observer = new MutationObserver(() => {
            checkHasContent();
          });

          observer.observe(screenEl, {
            childList: true,
            subtree: true,
            characterData: true
          });

          screenObserverRef.current = observer;
        };

        const checkContainersAndMount = () => {
          const selectionEl = document.querySelector('#cybersource-payment-selection');
          const screenEl = document.querySelector('#cybersource-payment-screen');

          if (!selectionEl || !screenEl) {
            console.warn('[CyberSource Unified Checkout v1]: Waiting for container elements in DOM...');
            setTimeout(checkContainersAndMount, 40);
            return;
          }

          setupScreenObserver(screenEl);

          // Strict Embedded Mode: object with paymentSelection and paymentScreen
          const embeddedTargets = {
            paymentSelection: '#cybersource-payment-selection',
            paymentScreen: '#cybersource-payment-screen'
          };

          console.log('[CyberSource Unified Checkout v1]: Calling checkout.mount({ paymentSelection, paymentScreen })...');
          checkout.mount(embeddedTargets)
            .then(handleTokenResolution)
            .catch(handleMountError);
        };

        checkContainersAndMount();
      } else {
        // Legacy Accept fallback if old script was loaded
        console.log('[CyberSource Unified Checkout (Legacy Accept Fallback)]: Initializing Accept(captureContext)...');
        const accept = await (window as any).Accept(captureContext);
        clientRef.current = accept;

        const up = await accept.unifiedPayments(false);
        checkoutRef.current = up;

        onReadyChange?.(true);

        const setupLegacyScreenObserver = (screenEl: Element) => {
          if (screenObserverRef.current) {
            screenObserverRef.current.disconnect();
          }

          const checkHasContent = () => {
            const hasChildren = screenEl.childElementCount > 0;
            const hasText = (screenEl.textContent || '').trim().length > 0;
            setIsPaymentScreenInjected(hasChildren || hasText);
          };

          checkHasContent();

          const observer = new MutationObserver(() => {
            checkHasContent();
          });

          observer.observe(screenEl, {
            childList: true,
            subtree: true,
            characterData: true
          });

          screenObserverRef.current = observer;
        };

        const checkContainersAndShow = () => {
          const selectionEl = document.querySelector('#cybersource-payment-selection');
          const screenEl = document.querySelector('#cybersource-payment-screen');

          if (!selectionEl || !screenEl) {
            console.warn('[CyberSource Unified Checkout]: Waiting for container elements in DOM...');
            setTimeout(checkContainersAndShow, 60);
            return;
          }

          setupLegacyScreenObserver(screenEl);

          console.log('[CyberSource Unified Checkout]: Calling up.show() with official containers...');
          up.show({
            containers: {
              paymentSelection: '#cybersource-payment-selection',
              paymentScreen: '#cybersource-payment-screen'
            }
          })
            .then(handleTokenResolution)
            .catch(handleMountError);
        };

        checkContainersAndShow();
      }
    } catch (err: any) {
      console.error('[Unified Checkout Mount Error]:', err);
      const msg = getErrorMessage(err);
      setPaymentError(msg);
      onError(msg);
    }
  };

  // 6. Authorize / Capture Payment on Backend
  const captureOrderWithTransientToken = async (transientToken: string, rawResult?: any, jti?: string) => {
    setIsSubmitting(true);
    setPaymentError(null);

    try {
      if (onTransientTokenReady) {
        await onTransientTokenReady({
          transientToken,
          jti,
          paymentResult: rawResult || transientToken
        });
        return;
      }

      const token = guestToken || guestTokenRef.current || localStorage.getItem('token') || localStorage.getItem('guest_token');

      if (orderId) {
        const res = await fetch('/api/payment/capture-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': 'Bearer ' + token } : {})
          },
          body: JSON.stringify({
            orderId,
            providerOrderId: orderId,
            gateway: 'CYBERSOURCE',
            extraData: {
              transientToken,
              paymentResult: rawResult || transientToken,
              jti,
              payerData: {
                ...payerData,
                name: cardholderName || payerData?.name
              },
              amount: total
            }
          })
        });

        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || 'تم رفض عملية الدفع من قبل البنك.');
        }

        // Check for 3DS Step-Up Challenge response
        if (data.captureData?.status === 'PENDING_AUTHENTICATION' && data.captureData?.stepUpUrl) {
          setStepUpUrl(data.captureData.stepUpUrl);
          return;
        }

        onSuccess(data);
      } else {
        // Direct atomic checkout call
        const effectivePayer = payerDataRef.current || payerData || {};
        let storedUser: any = null;
        try {
          const raw = localStorage.getItem('rasees_user');
          if (raw) storedUser = JSON.parse(raw);
        } catch (e) {}

        let res: Response;
        try {
          res = await fetch('/api/payment/checkout-and-pay', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': 'Bearer ' + token } : {})
            },
            body: JSON.stringify({
              items,
              customer: {
                fullName: effectivePayer.name || effectivePayer.fullName || cardholderName || storedUser?.name || 'عميل المتجر',
                email: effectivePayer.email || storedUser?.email || '',
                phone: effectivePayer.phone || storedUser?.phone || '0000000000',
                city: effectivePayer.city || storedUser?.city || 'تسليم رقمي',
                address: effectivePayer.address || storedUser?.address || 'محتوى رقمي',
                country: effectivePayer.country || 'PS'
              },
              couponCode,
              paymentGateway: 'CYBERSOURCE',
              paymentData: {
                transientToken,
                jti,
                paymentResult: rawResult || transientToken
              }
            })
          });
        } catch (netErr: any) {
          throw new Error('تعذر الاتصال بخادم الدفع. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.');
        }

        let data: any = null;
        try {
          data = await res.json();
        } catch (jsonErr) {
          data = null;
        }

        if (!res.ok) {
          throw new Error(data?.error || data?.message || 'فشلت عملية الدفع وتأكيد الحجز.');
        }

        if (data?.status === 'STEP_UP_REQUIRED' && data?.stepUpUrl) {
          setStepUpUrl(data.stepUpUrl);
          return;
        }

        onSuccess(data);
      }
    } catch (err: any) {
      console.error('[Capture Order Error]:', err);
      const msg = err.message || 'فشلت عملية الدفع وتأكيد الحجز. يرجى مراجعة بيانات البطاقة.';
      setPaymentError(msg);
      onErrorRef.current?.(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // One-click Sandbox Autofill Helper
  const handleAutofillTestCard = () => {
    setCardholderName('حامل بطاقة الاختبار');
    setExpMonth('12');
    setExpYear('2028');
  };

  useEffect(() => {
    if (!sessionSignature) return;
    if (lastSessionSignatureRef.current === sessionSignature) {
      return;
    }
    lastSessionSignatureRef.current = sessionSignature;
    initializedRef.current = false;
    initializeCaptureContext();

    return () => {
      cleanupSdkInstances();
    };
  }, [sessionSignature, initializeCaptureContext, cleanupSdkInstances]);

  useEffect(() => {
    if (captureContext && sdkLoaded && !initializedRef.current) {
      initializedRef.current = true;
      if (sessionMethod === 'MICROFORM') {
        mountFlexMicroform();
      } else {
        mountUnifiedCheckout();
      }
    }
  }, [captureContext, sdkLoaded, sessionMethod]);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 12 }, (_, i) => String(currentYear + i));

  return (
    <div className="w-full space-y-3" dir="rtl">
      {/* Error Alert */}
      {paymentError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex flex-col gap-2 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="grow">
              <span className="block font-black mb-0.5">تنبيه في عملية الدفع</span>
              <span className="text-rose-700 font-medium leading-relaxed">{paymentError}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              initializedRef.current = false;
              initializeCaptureContext();
            }}
            className="self-end flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* 3DS Step-Up Verification Box (if challenged by issuing bank) */}
      {stepUpUrl && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl space-y-3 animate-in fade-in">
          <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <span>المصادقة البنكية (3D Secure 2.0)</span>
          </div>
          <p className="text-xs text-blue-700 leading-relaxed font-medium">
            يتطلب البنك المصدر للبطاقة تأكيد هويتك عبر رمز التحقق السري (OTP).
          </p>
          <div className="w-full h-80 rounded-xl overflow-hidden border border-blue-200 bg-white shadow-inner">
            <iframe
              src={stepUpUrl}
              title="3DS Authentication Challenge"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* Primary Container - Seamless and flattened without redundant nested card borders */}
      <div className="relative min-h-[180px]">
        {initLoading && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 z-10 rounded-xl py-6">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            <div className="text-center">
              <span className="text-xs font-bold text-slate-800 block">جاري تجهيز نموذج الدفع الآمن...</span>
              <span className="text-[10px] text-slate-500 font-medium">اتصال آمن ومحمي مع البنك العربي</span>
            </div>
          </div>
        )}

        {(isSubmitting || isProcessing) && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 z-20 rounded-xl py-6">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <div className="text-center">
              <span className="text-xs font-bold text-slate-900 block">جاري معالجة وتأكيد الدفع بأمان...</span>
              <span className="text-[10px] text-slate-500 font-medium">يرجى الانتظار للحظات دون إغلاق الصفحة</span>
            </div>
          </div>
        )}



        {/* 1. Flex Microform Form (Primary Mode) */}
        {sessionMethod === 'MICROFORM' && (
          <form onSubmit={handleMicroformSubmit} className="space-y-4">
            {/* Cardholder Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>اسم حامل البطاقة (كما هو مطبوع على البطاقة)</span>
              </label>
              <input
                type="text"
                value={cardholderName}
                onChange={(e) => setCardholderName(e.target.value)}
                placeholder="مثال: AHMAD MOHAMMAD"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium uppercase transition-all"
              />
            </div>

            {/* Hosted Card Number */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                  <span>رقم البطاقة البنكية</span>
                </span>
                {detectedCardType && (
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md uppercase">
                    {detectedCardType}
                  </span>
                )}
              </label>
              {/* Hosted Field Container for Card Number */}
              <div 
                id="cybersource-microform-number"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/40 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all overflow-hidden"
              />
            </div>

            {/* Expiry & CVV Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Expiration Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>تاريخ الانتهاء</span>
                </label>
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <select
                    value={expMonth}
                    onChange={(e) => setExpMonth(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-center transition-all cursor-pointer"
                  >
                    {Array.from({ length: 12 }, (_, i) => {
                      const m = String(i + 1).padStart(2, '0');
                      return <option key={m} value={m}>{m}</option>;
                    })}
                  </select>
                  <select
                    value={expYear}
                    onChange={(e) => setExpYear(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-center transition-all cursor-pointer"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Hosted Security Code (CVV) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span>رمز الأمان (CVV)</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">3 أو 4 أرقام خلف البطاقة</span>
                </label>
                {/* Hosted Field Container for CVV */}
                <div 
                  id="cybersource-microform-cvv"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/40 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all overflow-hidden"
                />
              </div>
            </div>

            {/* Direct Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting || isProcessing || initLoading}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs md:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting || isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تأكيد الدفع مع البنك...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>دفع الآن بمبلغ {total.toFixed(2)} ₪</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* 2. Unified Checkout Container (Official Latest CyberSource Unified Checkout SDK v1 Integration) */}
        {sessionMethod === 'UNIFIED_CHECKOUT' && (
          <div className="w-full space-y-3">
            {/* Strategy 1: Official CyberSource Embedded Component (createComponent) Container */}
            <div 
              id="cybersource-embedded-card-container" 
              className="w-full transition-all rounded-xl"
            />

            {/* Strategy 2: Official CyberSource Payment Selection & Inline Payment Screen Containers (createCheckout) */}
            <div 
              id="cybersource-payment-selection" 
              className="w-full transition-all rounded-xl"
            />

            <div 
              id="cybersource-payment-screen" 
              className={`w-full transition-all ${
                isPaymentScreenInjected 
                  ? 'min-h-[280px] block' 
                  : 'hidden'
              }`}
            />
          </div>
        )}
      </div>

      {/* Security Guarantee Footer */}
      <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold text-slate-500 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>معاملة آمنة ومحمية بالكامل عبر البنك العربي</span>
        </div>
        <span className="text-slate-400 text-[10px]">دفع آمن وموثوق</span>
      </div>
    </div>
  );
};
