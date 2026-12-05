import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import useSWR from 'swr';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { storeService } from '@client/services/storeService';
import { 
  ShoppingBag, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  XCircle, 
  CreditCard,
  Lock,
  GraduationCap,
  ChevronDown,
  ChevronLeft,
  ShieldCheck,
  Check,
  X
} from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { PaymentGateway, CartItem } from '@shared/types';
import { SeoHead } from '@client/components/SeoHead';
import { evaluateCodEligibility, phoneValidation, optionalPhoneValidation, isValidEmail, isValidPhone } from '@shared/validations';
import { getProductPricing, formatPrice } from '@client/utils/priceUtils';
import { UnifiedCheckoutConsole } from '@client/components/checkout/UnifiedCheckoutConsole';
import { cn, normalizeImageUrl } from '@client/lib/utils';
import { z } from 'zod';
import validator from 'validator';

const DEFAULT_PRODUCT_FALLBACK = 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=600&q=80';
const DEFAULT_COURSE_FALLBACK = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=600&auto=format&fit=crop';

const customerSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(100, 'الاسم طويل جداً'),
  email: z.string().trim().min(1, 'البريد الإلكتروني مطلوب').refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح' }).max(150, 'البريد الإلكتروني طويل جداً'),
  phone: optionalPhoneValidation.or(z.literal('')).optional().nullable(),
  country: z.string().optional().default('PS'),
  city: z.string().trim().max(50, 'اسم المدينة طويل جداً').optional().default(''),
  address: z.string().trim().max(250, 'العنوان طويل جداً').optional().default(''),
  notes: z.string().trim().max(1000, 'الملاحظات طويلة جداً').optional().default('')
});

export const Checkout: React.FC = () => {
  const { cart, products: contextProducts, clearCart, updateCartQty, removeFromCart } = useStore();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // 1. Data Fetching via SWR
  const { data: productsData } = useSWR('/api/store/products', () => storeService.getProducts(), { dedupingInterval: 60000 });
  const { data: settings } = useSWR('/api/store/settings', () => storeService.getSettings(), { dedupingInterval: 60000 });
  const { data: paymentConfig } = useSWR('/api/payment/config', () => storeService.getPaymentConfig(), { dedupingInterval: 60000 });
  const { data: taxSettings } = useSWR('/api/store/tax-settings', () => fetch('/api/store/tax-settings').then(r => r.json()), { dedupingInterval: 60000 });

  const resolvedProducts = useMemo(() => {
    const listA = Array.isArray(productsData?.products)
      ? productsData.products
      : (Array.isArray(productsData) ? productsData : []);
    const listB = Array.isArray(contextProducts) ? contextProducts : [];

    // Merge both sources deduplicating by ID, preserving all available items
    const map = new Map<string, any>();
    listB.forEach((p: any) => { if (p?.id) map.set(String(p.id), p); });
    listA.forEach((p: any) => { if (p?.id) map.set(String(p.id), p); });
    return Array.from(map.values());
  }, [productsData, contextProducts]);

  // 2. Form & Customer State
  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    country: (user as any)?.country || 'PS',
    city: user?.city || '',
    address: user?.address || '',
    notes: ''
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [activeSection, setActiveSection] = useState<'contact' | 'shipping' | 'payment'>('contact');
  const [selectedGateway, setSelectedGateway] = useState<PaymentGateway | null>(null);
  
  // 3. Order Processing & Transaction State
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(() => localStorage.getItem('guest_token'));
  const [isPreparingOrder, setIsPreparingOrder] = useState<boolean>(false);
  const lastPreparedSignatureRef = useRef<string | null>(null);
  const lastOrderCreatedDataRef = useRef<any>(null);
  const isPreparingRef = useRef<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSuccessRedirect, setIsSuccessRedirect] = useState<boolean>(false);
  const [showCodSuccess, setShowCodSuccess] = useState<boolean>(false);
  const [pendingOrderConflict, setPendingOrderConflict] = useState<{
    orderId: string;
    orderNumber: string;
    reason: string;
  } | null>(null);
  const [isCancellingPending, setIsCancellingPending] = useState<boolean>(false);
  const [showMobileSummary, setShowMobileSummary] = useState<boolean>(false);

  // 4. Coupon State
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponLoading, setCouponLoading] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [idempotencyKey] = useState(() => Math.random().toString(36).substring(2) + Date.now().toString(36));

  const paymentSectionRef = useRef<HTMLDivElement>(null);

  // Sync logged-in user profile into form data
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        fullName: user.name || prev.fullName,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
        country: (user as any)?.country || prev.country || 'PS',
        city: user.city || prev.city,
        address: user.address || prev.address
      }));
    }
  }, [user]);

  // Transform cart items with live pricing & metadata
  const cartDetails = useMemo(() => {
    return cart
      .filter((item: any) => Boolean(item && (item.id || item.productId || item.courseId)))
      .map((item: any) => {
        const isCourse = item.itemType === 'COURSE' || Boolean(item.courseId);
        if (isCourse) {
          const courseId = String(item.id || item.courseId);
          const title = item.title || item.name || item.courseDetails?.title || 'دورة تدريبية';
          const rawImage = item.image || item.thumbnail || item.courseDetails?.thumbnail;
          const image = normalizeImageUrl(rawImage) || DEFAULT_COURSE_FALLBACK;
          const price = Number(item.currentPrice ?? item.price ?? item.courseDetails?.price ?? 0);
          const quantity = Math.max(1, Number(item.quantity) || 1);
          return {
            id: courseId,
            name: title,
            title,
            image,
            price,
            quantity,
            itemType: 'COURSE' as const,
            courseId,
            courseDetails: item.courseDetails
          };
        }

        const productId = String(item.productId || item.id || '');
        const product = resolvedProducts.find((p: any) => String(p.id) === productId)
          || (contextProducts || []).find((p: any) => String(p.id) === productId)
          || item.product;
        const pricing = product ? getProductPricing(product, user) : null;

        const title = product?.name || item.product?.name || item.title || item.name || 'منتج مادي';
        const rawImage = 
          product?.image || 
          (product?.images && product.images[0]) || 
          item.product?.image || 
          (item.product?.images && item.product.images[0]) || 
          item.image || 
          item.thumbnail;
        const image = normalizeImageUrl(rawImage) || DEFAULT_PRODUCT_FALLBACK;
        const price = Number(pricing?.currentPrice ?? item.currentPrice ?? item.price ?? item.unitPrice ?? product?.price ?? 0);
        const quantity = Math.max(1, Number(item.quantity) || 1);

        return {
          id: productId,
          name: title,
          title,
          image,
          price,
          quantity,
          itemType: 'PRODUCT' as const,
          productId,
          product: product || item.product
        };
      })
      .filter((item: any) => item.quantity > 0);
  }, [cart, resolvedProducts, contextProducts, user]);

  const hasPhysicalItems = useMemo(() => {
    return cartDetails.some(item => item.itemType === 'PRODUCT');
  }, [cartDetails]);

  // COD Eligibility evaluation
  const codEligibility = useMemo(() => {
    return evaluateCodEligibility(
      cartDetails.map(item => ({
        itemType: item.itemType,
        courseId: item.itemType === 'COURSE' ? item.id : null,
        productId: item.itemType === 'PRODUCT' ? item.id : null,
      })),
      settings?.enableCod ?? true
    );
  }, [cartDetails, settings?.enableCod]);

  const isCybersourceEnabled = Boolean(paymentConfig?.enableCybersource ?? settings?.enableCybersource);
  const isPaypalEnabled = Boolean(paymentConfig?.enablePaypal ?? settings?.enablePaypal);
  const isCodConfigEnabled = Boolean(paymentConfig?.enableCod ?? settings?.enableCod ?? true);
  const isCodEligible = codEligibility.isEligible;

  // Auto-select primary available gateway
  useEffect(() => {
    if (!selectedGateway) {
      if (isCybersourceEnabled) {
        setSelectedGateway(PaymentGateway.CYBERSOURCE);
      } else if (isPaypalEnabled) {
        setSelectedGateway(PaymentGateway.PAYPAL);
      } else if (isCodEligible && isCodConfigEnabled) {
        setSelectedGateway(PaymentGateway.COD);
      }
    } else {
      if (selectedGateway === PaymentGateway.CYBERSOURCE && !isCybersourceEnabled) {
        setSelectedGateway(isPaypalEnabled ? PaymentGateway.PAYPAL : isCodEligible ? PaymentGateway.COD : null);
      } else if (selectedGateway === PaymentGateway.PAYPAL && !isPaypalEnabled) {
        setSelectedGateway(isCybersourceEnabled ? PaymentGateway.CYBERSOURCE : isCodEligible ? PaymentGateway.COD : null);
      } else if (selectedGateway === PaymentGateway.COD && (!isCodConfigEnabled || !isCodEligible)) {
        setSelectedGateway(isCybersourceEnabled ? PaymentGateway.CYBERSOURCE : isPaypalEnabled ? PaymentGateway.PAYPAL : null);
      }
    }
  }, [isCybersourceEnabled, isPaypalEnabled, isCodConfigEnabled, isCodEligible, selectedGateway]);

  // Subtotals and Price Calculations
  const subtotal = useMemo(() => {
    return cartDetails.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  }, [cartDetails]);

  const freeShippingThreshold = Number(settings?.freeShippingThreshold) || 0;
  const isFreeShippingThresholdEnabled = Boolean(settings?.isFreeShippingThresholdEnabled);
  const globalShippingFee = Number(settings?.globalShippingFee) || 0;

  const shippingFee = useMemo(() => {
    if (!hasPhysicalItems) return 0;
    if (isFreeShippingThresholdEnabled && freeShippingThreshold > 0 && subtotal >= freeShippingThreshold) {
      return 0;
    }
    return globalShippingFee;
  }, [hasPhysicalItems, isFreeShippingThresholdEnabled, freeShippingThreshold, subtotal, globalShippingFee]);

  let discountAmount = 0;
  if (appliedCoupon) {
    if (typeof appliedCoupon.discountAmount === 'number') {
      discountAmount = appliedCoupon.discountAmount;
    } else if (appliedCoupon.type === 'PERCENTAGE') {
      discountAmount = (subtotal * appliedCoupon.value) / 100;
    } else {
      discountAmount = Number(appliedCoupon.value) || 0;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);

  const taxEnabled = taxSettings?.taxEnabled ?? true;
  const taxRate = Number(taxSettings?.taxRate) || 0;
  const taxInclusion = taxSettings?.taxInclusion || 'EXCLUSIVE';
  const applyToShipping = Boolean(taxSettings?.applyToShipping);

  const taxableBase = discountedSubtotal + (applyToShipping ? shippingFee : 0);
  let taxAmount = 0;
  let grandTotal = discountedSubtotal + shippingFee;

  if (taxEnabled && taxRate > 0) {
    if (taxInclusion === 'INCLUSIVE') {
      taxAmount = taxableBase - (taxableBase / (1 + (taxRate / 100)));
      taxAmount = Math.round((taxAmount + Number.EPSILON) * 100) / 100;
      grandTotal = discountedSubtotal + shippingFee;
    } else {
      taxAmount = (taxableBase * taxRate) / 100;
      taxAmount = Math.round((taxAmount + Number.EPSILON) * 100) / 100;
      grandTotal = discountedSubtotal + shippingFee + taxAmount;
    }
  }

  // Handle Form Change
  const handleFormChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Validate Form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    const nameVal = formData.fullName.trim() || user?.name || '';
    const emailVal = formData.email.trim() || user?.email || '';

    if (!nameVal || nameVal.length < 2) {
      errors.fullName = 'الاسم يجب أن يكون حرفين على الأقل';
    }

    if (!emailVal || !isValidEmail(emailVal)) {
      errors.email = 'يرجى إدخال بريد إلكتروني صحيح';
    }

    if (hasPhysicalItems) {
      const phoneVal = formData.phone.trim() || user?.phone || '';
      if (!phoneVal || !isValidPhone(phoneVal)) {
        errors.phone = 'يرجى إدخال رقم هاتف صحيح لتنسيق التوصيل';
      }
      if (!formData.city.trim()) {
        errors.city = 'يرجى إدخال اسم المدينة لتوصيل الطلب';
      }
      if (!formData.address.trim() || formData.address.trim().length < 4) {
        errors.address = 'يرجى إدخال تفاصيل العنوان بدقة';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Real-time readiness check for the customer & shipping form
  const formReadiness = useMemo(() => {
    const nameVal = (formData.fullName.trim() || user?.name || '').trim();
    const emailVal = (formData.email.trim() || user?.email || '').trim();

    if (!nameVal || nameVal.length < 2) {
      return { isReady: false, missingMessage: 'يرجى إدخال الاسم الكامل (حرفين على الأقل)' };
    }
    if (!emailVal || !isValidEmail(emailVal)) {
      return { isReady: false, missingMessage: 'يرجى إدخال بريد إلكتروني صحيح' };
    }

    if (hasPhysicalItems) {
      const phoneVal = (formData.phone.trim() || user?.phone || '').trim();
      if (!phoneVal || !isValidPhone(phoneVal)) {
        return { isReady: false, missingMessage: 'يرجى إدخال رقم هاتف صحيح لتنسيق التوصيل' };
      }
      if (!formData.city.trim()) {
        return { isReady: false, missingMessage: 'يرجى إدخال اسم المدينة لتوصيل الطلب' };
      }
      if (!formData.address.trim() || formData.address.trim().length < 4) {
        return { isReady: false, missingMessage: 'يرجى إدخال تفاصيل العنوان بدقة (اسم الشارع والمعلم)' };
      }
    }

    return { isReady: true, missingMessage: null };
  }, [formData, hasPhysicalItems, user]);

  // Unique signature representing the exact items, prices, and customer data
  const orderSignature = useMemo(() => {
    if (!formReadiness.isReady || cartDetails.length === 0) return null;
    const itemsPart = cartDetails.map(c => `${c.id}:${c.quantity}:${c.price}`).sort().join('|');
    const userPart = `${formData.fullName.trim()}|${formData.email.trim()}|${formData.phone.trim()}|${formData.city.trim()}|${formData.address.trim()}|${appliedCoupon?.code || ''}|${grandTotal}`;
    return `${itemsPart}__${userPart}`;
  }, [formReadiness.isReady, cartDetails, formData, appliedCoupon?.code, grandTotal]);

  // Coupon Application
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError(null);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('guest_token');
      const res = await fetch('/api/store/validate-coupon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          code: couponCode.trim().toUpperCase(),
          subtotal,
          email: (formData.email || user?.email || '').trim(),
          items: cartDetails
        })
      });

      const data = await res.json();
      if (!res.ok || data.valid === false) {
        throw new Error(data.error || 'الكوبون المدخل غير صالح أو منتهي الصلاحية');
      }

      setAppliedCoupon(data.coupon || data);
    } catch (err: any) {
      setCouponError(err.message || 'فشل تطبيق الكوبون');
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError(null);
  };

  // Create Backend Order (Shared between gateways)
  const createBackendOrder = async (gatewayOverride?: PaymentGateway): Promise<string> => {
    if (!validateForm()) {
      throw new Error('يرجى استكمال البيانات المطلوبة أولاً.');
    }

    if (isPreparingRef.current) {
      if (createdOrderId) return createdOrderId;
    }

    isPreparingRef.current = true;
    setIsPreparingOrder(true);
    setErrorMsg(null);

    try {
      const finalGateway = gatewayOverride || selectedGateway || PaymentGateway.CYBERSOURCE;
      const isDigitalOnly = !hasPhysicalItems;
      const customerPayload = {
        name: (formData.fullName.trim() || user?.name || 'عميل').trim(),
        email: (formData.email.trim() || user?.email || '').trim(),
        phone: (formData.phone.trim() || user?.phone || (isDigitalOnly ? '0000000000' : '')).trim(),
        country: formData.country || 'PS',
        city: (formData.city.trim() || (isDigitalOnly ? 'تسليم رقمي' : '')).trim(),
        address: (formData.address.trim() || (isDigitalOnly ? 'محتوى رقمي' : '')).trim(),
        notes: formData.notes.trim()
      };

      const orderItems = cartDetails.map(c => {
        if (c.itemType === 'COURSE') {
          return {
            courseId: c.id,
            itemType: 'COURSE' as const,
            quantity: c.quantity || 1
          };
        }
        return {
          productId: c.id,
          itemType: 'PRODUCT' as const,
          quantity: c.quantity
        };
      });

      const isGuest = !user;
      const endpoint = isGuest ? '/api/store/guest-checkout' : '/api/store/orders';
      const token = localStorage.getItem('token');

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          ...(token && !isGuest ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          items: orderItems,
          paymentGateway: finalGateway,
          couponCode: appliedCoupon?.code,
          customer: customerPayload
        })
      });

      const data = await res.json();

      if (res.status === 409) {
        if (data.code === 'DUPLICATE_COURSE_PURCHASE_BLOCKED' || data.blockedCourses) {
          const pendingBlocked = data.blockedCourses?.find((b: any) => b.code === 'PENDING_ORDER_EXISTS');
          if (pendingBlocked) {
            setPendingOrderConflict({
              orderId: pendingBlocked.orderId || pendingBlocked.orderNumber,
              orderNumber: pendingBlocked.orderNumber || 'الطلب المعلق',
              reason: pendingBlocked.reason || data.error || 'يوجد لديك طلب معلق مسبقاً لهذا المحتوى.'
            });
          }
        }
        throw new Error(data.error || 'يوجد تعارض في محتويات الطلب أو شراء مكرر لدورة تدريبية.');
      }

      if (!res.ok) {
        throw new Error(data.error || 'فشل إنشاء الطلب في النظام.');
      }

      lastOrderCreatedDataRef.current = data;

      if (data.token && isGuest) {
        localStorage.setItem('guest_token', data.token);
        setGuestToken(data.token);
      }

      const orderId = data.order?.id || data.id;
      setCreatedOrderId(orderId);
      if (orderSignature) {
        lastPreparedSignatureRef.current = orderSignature;
      }
      return orderId;
    } finally {
      isPreparingRef.current = false;
      setIsPreparingOrder(false);
    }
  };

  // Reset created order if cart items or coupon changes to avoid amount mismatch
  useEffect(() => {
    setCreatedOrderId(null);
    lastPreparedSignatureRef.current = null;
  }, [cart, appliedCoupon]);

  // Success Handler
  const handlePaymentSuccess = (result: any) => {
    setIsSuccessRedirect(true);
    if (result?.user && result?.token) {
      localStorage.setItem('token', result.token);
      localStorage.setItem('rasees_user', JSON.stringify(result.user));
      setUser(result.user);
    }
    clearCart();
    localStorage.removeItem('guest_token');

    const createdData = lastOrderCreatedDataRef.current || {};
    const effectiveOrder = result?.order || createdData?.order || { id: createdOrderId };
    const effectiveUser = result?.user || createdData?.user || user;
    const effectiveRawPassword = result?.rawPassword || createdData?.rawPassword || null;
    const effectiveToken = result?.token || createdData?.token || null;

    const orderPayload = {
      order: effectiveOrder,
      orderNumber: effectiveOrder?.orderNumber || effectiveOrder?.id || createdOrderId || 'ORD-SUCCESS',
      user: effectiveUser,
      rawPassword: effectiveRawPassword,
      token: effectiveToken,
      items: cartDetails,
      grandTotal,
      subtotal,
      discount: discountAmount,
      shipping: shippingFee,
      tax: taxAmount,
      paymentGateway: selectedGateway || 'CYBERSOURCE',
      customer: {
        fullName: formData.fullName || effectiveOrder.guestName || effectiveUser?.name || 'العميل الكريم',
        email: formData.email || effectiveOrder.guestEmail || effectiveUser?.email || '',
        phone: formData.phone || effectiveOrder.phone || effectiveUser?.phone || '',
        city: formData.city || effectiveOrder.city || effectiveUser?.city || '',
        address: formData.address || effectiveOrder.address || effectiveUser?.address || '',
        country: formData.country || effectiveOrder.country || 'PS',
        notes: formData.notes || effectiveOrder.notes || ''
      }
    };

    try {
      sessionStorage.setItem('last_order_data', JSON.stringify(orderPayload));
      localStorage.setItem('last_order_data', JSON.stringify(orderPayload));
    } catch (e) {}
    
    setTimeout(() => {
      navigate('/thanks', { state: orderPayload, replace: true });
    }, 600);
  };

  // COD Order Submission
  const handleCodSubmit = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const orderId = await createBackendOrder(PaymentGateway.COD);
      const resData = lastOrderCreatedDataRef.current || {};

      if (resData.token && resData.user) {
        localStorage.setItem('token', resData.token);
        localStorage.setItem('rasees_user', JSON.stringify(resData.user));
        setUser(resData.user);
      }

      clearCart();
      localStorage.removeItem('guest_token');

      const effectiveOrder = resData.order || { id: orderId, orderNumber: orderId };
      const effectiveUser = resData.user || user;
      const effectiveRawPassword = resData.rawPassword || null;

      const orderPayload = {
        order: effectiveOrder,
        orderNumber: effectiveOrder?.orderNumber || orderId,
        user: effectiveUser,
        rawPassword: effectiveRawPassword,
        token: resData.token || null,
        items: cartDetails,
        grandTotal,
        subtotal,
        discount: discountAmount,
        shipping: shippingFee,
        tax: taxAmount,
        paymentGateway: PaymentGateway.COD,
        customer: {
          fullName: formData.fullName || effectiveOrder.guestName || effectiveUser?.name || 'العميل الكريم',
          email: formData.email || effectiveOrder.guestEmail || effectiveUser?.email || '',
          phone: formData.phone || effectiveOrder.phone || effectiveUser?.phone || '',
          city: formData.city || effectiveOrder.city || effectiveUser?.city || '',
          address: formData.address || effectiveOrder.address || effectiveUser?.address || '',
          country: formData.country || effectiveOrder.country || 'PS',
          notes: formData.notes || effectiveOrder.notes || ''
        }
      };

      try {
        sessionStorage.setItem('last_order_data', JSON.stringify(orderPayload));
        localStorage.setItem('last_order_data', JSON.stringify(orderPayload));
      } catch (e) {}

      navigate('/thanks', { state: orderPayload, replace: true });
    } catch (err: any) {
      setErrorMsg(err.message || 'حدث خطأ أثناء تأكيد الطلب.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel Pending Order Conflict
  const handleCancelPendingOrder = async () => {
    if (!pendingOrderConflict) return;
    setIsCancellingPending(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('guest_token');
      const orderIdToCancel = pendingOrderConflict.orderId;
      const res = await fetch(`/api/store/orders/${orderIdToCancel}/cancel-pending`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          orderId: orderIdToCancel,
          email: formData.email || user?.email || ''
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل إلغاء الطلب المعلق');

      const cancelledOrderNum = pendingOrderConflict.orderNumber;
      setPendingOrderConflict(null);
      setCreatedOrderId(null);
      setSuccessMsg(`تم إلغاء الطلب المعلق السابق (${cancelledOrderNum}) بنجاح. يمكنك الآن المتابعة لإتمام طلبك.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'تعذر إلغاء الطلب المعلق.');
    } finally {
      setIsCancellingPending(false);
    }
  };

  // Resume Pending Order
  const handleResumePendingOrder = () => {
    if (pendingOrderConflict) {
      setCreatedOrderId(pendingOrderConflict.orderId);
      setPendingOrderConflict(null);
    }
  };

  // Empty Cart View
  if (cart.length === 0 && !isSuccessRedirect && !showCodSuccess) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center" dir="rtl">
        <div className="bg-white border border-slate-200/90 rounded-3xl p-12 shadow-2xs space-y-4">
          <div className="w-20 h-20 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto border border-slate-200/60 text-slate-400">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">سلة المشتريات فارغة</h1>
          <p className="text-slate-500 text-xs md:text-sm font-medium max-w-sm mx-auto">
            تصفح الدورات والمنتجات المميزة وأضف ما يناسبك إلى السلة لإتمام عملية الشراء.
          </p>
          <div className="pt-4">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs md:text-sm transition-all shadow-xs"
            >
              <span>تصفح المتجر</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // COD Success View
  if (showCodSuccess) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center" dir="rtl">
        <div className="bg-white border border-slate-200/90 rounded-3xl p-10 shadow-lg space-y-5">
          <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200 text-emerald-600 shadow-2xs">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">تم تسجيل طلبك بنجاح!</h1>
          <p className="text-xs md:text-sm text-slate-600 font-medium max-w-md mx-auto leading-relaxed">
            شكراً لك. سيقوم مندوب التوصيل بالاتصال بك قريباً لمعاينة الطلب واستلام المبلغ نقداً أو عبر البطاقة.
          </p>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/dashboard/orders"
              className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all shadow-xs"
            >
              متابعة طلباتي
            </Link>
            <Link
              to="/shop"
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all"
            >
              متابعة التسوق
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Redirecting State
  if (isSuccessRedirect) {
    return (
      <div className="max-w-lg mx-auto px-4 py-32 text-center flex flex-col items-center justify-center gap-4" dir="rtl">
        <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-200">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
        <h2 className="text-xl font-black text-slate-900">تم إتمام الدفع بنجاح!</h2>
        <p className="text-xs text-slate-500 font-medium">جاري توجيهك إلى حسابك ومحتوى الدورات والطلبات...</p>
      </div>
    );
  }

  return (
    <>
      <SeoHead title={`إتمام الطلب والدفع الآمن | ${settings?.siteName || 'المتجر'}`} robots="noindex, nofollow" />

      {/* Minimalist Apple-Style Checkout Navigation Bar */}
      <header className="border-b border-black/[0.06] bg-white/80 backdrop-blur-xl sticky top-0 z-30 transition-all" dir="rtl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          {/* Dynamic Platform Logo */}
          <Link to="/" className="flex items-center gap-2.5 group focus:outline-none" title={settings?.siteName || 'الصفحة الرئيسية'}>
            {settings?.logo ? (
              <img
                src={settings.logo}
                alt={settings?.siteName || 'Logo'}
                className="h-7 sm:h-8 max-w-[130px] sm:max-w-[160px] object-contain transition-opacity group-hover:opacity-85"
              />
            ) : (
              <span className="text-base sm:text-lg font-semibold tracking-tight text-stone-900 group-hover:text-stone-600 transition-colors">
                {settings?.siteName || 'المتجر'}
              </span>
            )}
          </Link>

          {/* Minimalist Action & Trust Indicator */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500 select-none">
              <Lock className="w-3.5 h-3.5 text-stone-500" />
              <span>دفع آمن</span>
            </div>

            <div className="h-4 w-px bg-stone-200" />

            <Link
              to="/cart"
              className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-950 transition-colors"
              title="العودة إلى سلة المشتريات"
            >
              <span>العودة للسلة</span>
              <ChevronLeft className="w-4 h-4 rtl:rotate-0 text-stone-400" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Unified Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24" dir="rtl">
        {/* Global Success Alert */}
        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-medium mb-6 flex items-start justify-between gap-3 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="block font-bold mb-0.5">تم بنجاح</span>
                <span className="leading-relaxed text-emerald-800">{successMsg}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="text-emerald-700 hover:text-emerald-950 p-1 transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Global Error Alert */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-medium mb-6 flex items-start justify-between gap-3 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="block font-bold mb-0.5">تنبيه</span>
                <span className="leading-relaxed text-rose-800">{errorMsg}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-700 hover:text-rose-950 p-1 transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Pending Order Conflict Alert Box */}
        {pendingOrderConflict && (
          <div className="p-5 bg-amber-50 border border-amber-300 rounded-2xl text-slate-800 mb-6 shadow-xs animate-in fade-in">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 text-amber-800 rounded-xl shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="grow space-y-1">
                <h3 className="text-sm font-black text-slate-900">
                  يوجد لديك طلب معلق مسبقاً (#{pendingOrderConflict.orderNumber})
                </h3>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  {pendingOrderConflict.reason}
                </p>
                <div className="pt-3 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResumePendingOrder}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>متابعة الدفع للطلب المعلق</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelPendingOrder}
                    disabled={isCancellingPending}
                    className="px-4 py-2 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    {isCancellingPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    )}
                    <span>إلغاء الطلب المعلق والبدء من جديد</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Unified Master Console (Merging Cart Summary, Contact Info, Shipping Address & Payment Method) */}
        <div ref={paymentSectionRef}>
          <UnifiedCheckoutConsole
            items={cartDetails}
            subtotal={subtotal}
            discount={discountAmount}
            shipping={shippingFee}
            tax={taxAmount}
            grandTotal={grandTotal}
            onUpdateQty={(id, newQty) => updateCartQty(id, newQty)}
            onRemoveItem={(id) => removeFromCart(id)}
            freeShippingThreshold={freeShippingThreshold}
            taxRate={taxRate}
            taxInclusive={taxInclusion === 'INCLUSIVE'}
            couponCode={couponCode}
            couponApplied={Boolean(appliedCoupon)}
            couponLoading={couponLoading}
            couponError={couponError}
            onCouponChange={setCouponCode}
            onApplyCoupon={handleApplyCoupon}
            onRemoveCoupon={handleRemoveCoupon}
            user={user}
            formData={formData}
            onFormChange={handleFormChange}
            formErrors={formErrors}
            hasPhysicalItems={hasPhysicalItems}
            selectedGateway={selectedGateway}
            onSelectGateway={(method) => {
              setSelectedGateway(method);
              setErrorMsg(null);
            }}
            isCybersourceEnabled={isCybersourceEnabled}
            isPaypalEnabled={isPaypalEnabled}
            isCodConfigEnabled={isCodConfigEnabled}
            isCodEligible={isCodEligible}
            codIneligibilityReason={codEligibility.reason}
            createdOrderId={createdOrderId}
            guestToken={guestToken}
            isPreparingOrder={isPreparingOrder}
            formReadiness={formReadiness}
            onInitCyberSourceOrder={() => createBackendOrder(PaymentGateway.CYBERSOURCE)}
            paypalClientId={paymentConfig?.clientId || null}
            onPaymentSuccess={handlePaymentSuccess}
            onPaymentError={(errMsg) => setErrorMsg(errMsg)}
            onPayPalCreateOrder={() => createBackendOrder(PaymentGateway.PAYPAL)}
            onSubmitCodOrder={handleCodSubmit}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>
    </>
  );
};
