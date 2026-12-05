import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { Product, Category, CartItem, Message, Order, SiteSettings, UserRole, OrderStatus, PaymentGateway } from '@shared/types';
import { useAuth } from './AuthContext';
import { fetchApi } from '../services/api';
import { adminService } from '../services/adminService';
import { storeService } from '../services/storeService';
import { lmsService } from '../services/lmsService';

interface StoreContextType {
  products: Product[];
  categories: Category[];
  cart: CartItem[];
  wishlist: string[];
  messages: Message[];
  orders: Order[];
  settings: SiteSettings;
  enrolledCourseIds: Set<string>;
  isCourseEnrolled: (courseId: string) => boolean;
  addToCart: (productOrId: string | Product, quantity?: number) => void;
  addCourseToCart: (course: { id: string; title: string; price: number; thumbnail?: string }) => Promise<{ success: boolean; message?: string; blockedCourses?: any[] }>;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, quantity: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  submitMessage: (message: Omit<Message, 'id' | 'isRead' | 'replies' | 'createdAt'>) => void;
  placeOrder: (paymentGateway: PaymentGateway, couponCode?: string, customerInfo?: any) => Promise<void>;
  updateProduct: (product: Product) => void;
  addProduct: (product: Omit<Product, 'id'>) => void;
  deleteProduct: (id: string) => void;
  addCategory: (category: Omit<Category, 'id'>) => Promise<any>;
  updateCategory: (id: string, category: Partial<Category>) => Promise<any>;
  deleteCategory: (id: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  replyToMessage: (messageId: string, content: string) => void;
  updateSettings: (settings: SiteSettings) => void;
  approveUser: (userId: string) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const safeJsonParse = <T,>(str: string | null, fallback: T): T => {
    if (!str) return fallback;
    try {
      return JSON.parse(str);
    } catch {
      return fallback;
    }
  };

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;

  const [products, setProducts] = useState<Product[]>(() => {
    if (initialSsrData?.products && initialSsrData.products.length > 0) {
      return initialSsrData.products;
    }
    const saved = localStorage.getItem('rasees_products');
    const parsed = safeJsonParse<Product[]>(saved, []);
    return parsed.filter(p => p.id && !p.id.startsWith('prod-') && p.id !== '1' && p.id !== '2');
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    if (initialSsrData?.categories && initialSsrData.categories.length > 0) {
      return initialSsrData.categories;
    }
    const saved = localStorage.getItem('rasees_categories');
    const parsed = safeJsonParse<Category[]>(saved, []);
    return parsed.filter(c => c.id && !c.id.startsWith('cat-') && c.id !== '1' && c.id !== '2');
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    const savedCart = localStorage.getItem('rasees_cart');
    return safeJsonParse(savedCart, []);
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    const savedWishlist = localStorage.getItem('rasees_wishlist');
    return safeJsonParse(savedWishlist, []);
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(() => {
    if (initialSsrData?.settings) {
      return initialSsrData.settings;
    }
    const saved = localStorage.getItem('rasees_settings');
    const parsed = safeJsonParse(saved, null);
    return parsed || {
      siteName: 'شركة AZAI',
      phone: '+970 59 900 0000',
      email: 'info@azai.com',
      address: 'فلسطين - شركة AZAI للتجارة والتوريدات',
      socialLinks: []
    };
  });

  // Async load data optimized with SWR to prevent double fetching
  const neededIdsString = useMemo(() => Array.from(new Set([...cart.map(c => c.productId), ...wishlist])).sort().join(','), [cart, wishlist]);
  const neededIds = useMemo(() => neededIdsString ? neededIdsString.split(',') : [], [neededIdsString]);
  
  // Include user auth state in SWR key to dynamically refresh pricing when the user logs in/out
  const cacheKeySuffix = user ? `_${user.id}_${user.role}_${user.isApproved}` : '_guest';

  // Only query /store/products/init if there are active items in cart or wishlist
  const initProductsKey = neededIds.length > 0 ? ['/store/products/init', neededIdsString, cacheKeySuffix] : null;

  const { data: fetchedProducts } = useSWR(
    initProductsKey,
    () => storeService.getInitialProducts(neededIds).catch(() => []),
    { 
      fallbackData: initialSsrData?.products,
      revalidateIfStale: false,
      revalidateOnFocus: false, 
      revalidateOnMount: true,
      dedupingInterval: 60000 
    }
  );

  const { mutate } = useSWRConfig();

  const { data: fetchedCategories } = useSWR(
    '/store/categories', 
    () => storeService.getCategories().catch(() => []),
    { 
      fallbackData: initialSsrData?.categories,
      revalidateIfStale: true,
      revalidateOnFocus: false, 
      dedupingInterval: 30000 
    }
  );

  const { data: fetchedSettings } = useSWR(
    '/store/settings',
    () => storeService.getSettings().catch(() => null),
    { 
      fallbackData: initialSsrData?.settings || undefined,
      revalidateIfStale: false,
      revalidateOnFocus: false, 
      dedupingInterval: 60000, 
      keepPreviousData: true 
    }
  );

  useEffect(() => {
    const handleGlobalCachePurge = () => {
      try {
        mutate(() => true, undefined, { revalidate: true });
        storeService.getSettings(true).then((s) => {
          if (s) {
            let settingsBody = { ...s };
            if (typeof settingsBody.socialLinks === 'string') {
              try {
                settingsBody.socialLinks = JSON.parse(settingsBody.socialLinks);
              } catch (e) {
                settingsBody.socialLinks = [];
              }
            }
            setSettings(settingsBody);
          }
        });
        storeService.getCategories(undefined, true).then((c) => {
          if (c && c.length > 0) setCategories(c);
        });
      } catch (e) {}
    };

    window.addEventListener('global-cache-cleared', handleGlobalCachePurge);
    window.addEventListener('payment-settings-updated', handleGlobalCachePurge);
    return () => {
      window.removeEventListener('global-cache-cleared', handleGlobalCachePurge);
      window.removeEventListener('payment-settings-updated', handleGlobalCachePurge);
    };
  }, [mutate]);

  const isStudentAccount = Boolean(user?.id && user.role === UserRole.CLIENT);
  const { data: userCoursesData } = useSWR(
    isStudentAccount ? [`/lms/my-courses`, user!.id] : null,
    () => lmsService.getMyCourses().catch(() => ({ enrollments: [] })),
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  const enrolledCourseIds = useMemo(() => {
    const enrollments = userCoursesData?.enrollments || [];
    const set = new Set<string>();
    enrollments.forEach((e: any) => {
      const id = e.id || e.courseId;
      if (id) set.add(id);
    });
    return set;
  }, [userCoursesData]);

  const isCourseEnrolled = (courseId: string): boolean => {
    return Boolean(courseId && enrolledCourseIds.has(courseId));
  };

  useEffect(() => {
    if (fetchedProducts && fetchedProducts.length > 0) setProducts(fetchedProducts);
  }, [fetchedProducts]);

  useEffect(() => {
    if (fetchedCategories && fetchedCategories.length > 0) setCategories(fetchedCategories);
  }, [fetchedCategories]);

  useEffect(() => {
    if (fetchedSettings) {
      let settingsBody = { ...fetchedSettings };
      if (typeof settingsBody.socialLinks === 'string') {
        try {
          settingsBody.socialLinks = JSON.parse(settingsBody.socialLinks);
        } catch (e) {
          settingsBody.socialLinks = [];
        }
      }
      setSettings(settingsBody);
    }
  }, [fetchedSettings]);


  const safeLocalStorageSet = (key: string, value: any) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn(`Failed to save ${key} to localStorage:`, e);
    }
  };

  // Sync essential user/store state to LocalStorage without unnecessary serialization churn
  useEffect(() => { if (products.length > 0) safeLocalStorageSet('rasees_products', products); }, [products]);
  useEffect(() => { if (categories.length > 0) safeLocalStorageSet('rasees_categories', categories); }, [categories]);
  useEffect(() => { safeLocalStorageSet('rasees_settings', settings); }, [settings]);
  useEffect(() => { safeLocalStorageSet('rasees_cart', cart); }, [cart]);
  useEffect(() => { safeLocalStorageSet('rasees_wishlist', wishlist); }, [wishlist]);

  const toggleWishlist = (productId: string) => {
    setWishlist(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      }
      return [...prev, productId];
    });
  };

  const addToCart = (productOrId: string | Product, quantity: number = 1) => {
    const isObject = typeof productOrId !== 'string';
    const productId = isObject ? (productOrId as Product).id : productOrId as string;
    
    // Add to context cache if not exist
    if (isObject) {
      setProducts(prev => {
        if (!prev.find(p => p.id === productId)) {
          return [...prev, productOrId as Product];
        }
        return prev;
      });
    }

    setCart(prev => {
      const existing = prev.find(item => item.productId === productId);
      const newQty = existing ? existing.quantity + quantity : quantity;
      
      const snapshot = isObject ? {
        itemType: 'PRODUCT' as const,
        product: productOrId as Product,
        productId,
        quantity: newQty
      } : {};

      if (existing) {
        return prev.map(item => item.productId === productId ? { ...item, ...snapshot, quantity: newQty } : item);
      }
      return [...prev, { productId, quantity, itemType: 'PRODUCT' as const, ...(isObject ? { product: productOrId as Product } : {}) }];
    });
  };

  const addCourseToCart = async (course: { id: string; title: string; price: number; thumbnail?: string }) => {
    // Check if already in cart
    const existing = cart.find(item => item.courseId === course.id || item.productId === course.id);
    if (existing) {
      return { success: false, message: "الدورة موجودة بالفعل في سلة المشتريات." };
    }

    // Perform real-time guard check with server
    try {
      const res = await lmsService.checkCourseEligibility([course.id], user?.email);
      if (!res.eligible) {
        const errorMsg = res.message || `لا يمكنك شراء دورة "${course.title}" لأنك مشترك فيها بالفعل أو لديك طلب معلق.`;
        return { success: false, message: errorMsg, blockedCourses: res.blockedCourses };
      }
    } catch (err) {
      console.warn("Course eligibility check warning on addCourseToCart:", err);
    }

    setCart(prev => {
      const exists = prev.find(item => item.courseId === course.id || item.productId === course.id);
      if (exists) return prev;
      return [...prev, {
        courseId: course.id,
        itemType: 'COURSE',
        quantity: 1,
        courseDetails: {
          id: course.id,
          title: course.title,
          price: course.price,
          thumbnail: course.thumbnail
        }
      }];
    });

    return { success: true };
  };

  const updateCartQty = (productId: string, quantity: number) => {
    setCart(prev => {
      const newQty = Math.max(1, quantity);
      return prev.map(item => (item.productId === productId || item.courseId === productId) ? { ...item, quantity: newQty } : item);
    });
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.productId !== id && item.courseId !== id));
  };

  const clearCart = () => setCart([]);

  const submitMessage = async (msg: Omit<Message, 'id' | 'isRead' | 'replies' | 'createdAt'>) => {
    try {
      const savedMessage = await storeService.contact(msg);
      setMessages(prev => [savedMessage, ...prev]);
      return savedMessage;
    } catch (err) {
      console.error('Failed to submit message', err);
      throw err;
    }
  };

  const placeOrder = async (promo: PaymentGateway, couponCode?: string, customerInfo?: any) => {
    if (!user) return;
    
    // Server will fetch actual prices, we just map the minimum payload
    const orderItems = cart.map(item => {
      if (item.itemType === 'COURSE' || item.courseId) {
        return {
          courseId: item.courseId || item.productId,
          itemType: 'COURSE' as const,
          quantity: item.quantity || 1,
          historicalItemPrice: 0
        };
      }
      return {
        productId: item.productId,
        itemType: 'PRODUCT' as const,
        quantity: item.quantity,
        historicalItemPrice: 0
      };
    });

    try {
      const createdOrder = await fetchApi('/store/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: orderItems,
          paymentGateway: promo,
          couponCode,
          customer: customerInfo
        })
      });
      setOrders(prev => [createdOrder, ...prev]);
      clearCart();
    } catch (err) {
      console.error('Failed to place order', err);
      throw err;
    }
  };

  // Admin Functions
  const addProduct = async (p: Omit<Product, 'id'>) => {
    try {
      const res = await adminService.addProduct(p);
      setProducts(prev => [res, ...prev]);
    } catch(e) { console.error(e) }
  };
  const updateProduct = async (p: Product) => {
    try {
      const res = await adminService.updateProduct(p.id, p);
      setProducts(prev => prev.map(old => old.id === p.id ? res : old));
    } catch(e) { console.error(e) }
  };
  const deleteProduct = async (id: string) => {
    try {
      await adminService.deleteProduct(id);
      setProducts(prev => prev.filter(p => p.id !== id));
    } catch(e) { console.error(e) }
  };
  
  const addCategory = async (c: Omit<Category, 'id'>) => {
    try {
      const res = await adminService.addCategory(c);
      setCategories(prev => [...prev, res]);
      return res;
    } catch(e) { console.error(e); throw e; }
  };
  const updateCategory = async (id: string, c: Partial<Category>) => {
    try {
      const res = await adminService.updateCategory(id, c);
      setCategories(prev => prev.map(cat => cat.id === id ? res : cat));
      return res;
    } catch(e) { console.error(e); throw e; }
  };
  const deleteCategory = async (id: string) => {
    try {
      await adminService.deleteCategory(id);
      setCategories(prev => prev.filter(c => c.id !== id));
    } catch(e: any) { 
      console.error(e); 
      throw e; // We want the UI to catch the error and show the message (e.g. constraints)
    }
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
  
  const replyToMessage = (messageId: string, content: string) => {
    setMessages(prev => prev.map(m => m.id === messageId ? {
      ...m,
      isRead: true,
      replies: [...m.replies, { content, date: new Date().toISOString() }]
    } : m));
  };

  const updateSettings = (s: SiteSettings) => {
    let parsedSettings = { ...s };
    if (typeof parsedSettings.socialLinks === 'string') {
      try {
        parsedSettings.socialLinks = JSON.parse(parsedSettings.socialLinks as string);
      } catch (e) {
        parsedSettings.socialLinks = [];
      }
    }
    setSettings(parsedSettings);
  };

  const approveUser = async (userId: string) => {
    console.warn("approveUser is deprecated");
  };

  return (
    <StoreContext.Provider value={{
      products, categories, cart, wishlist, messages, orders, settings,
      enrolledCourseIds, isCourseEnrolled,
      addToCart, addCourseToCart, removeFromCart, updateCartQty, clearCart, toggleWishlist, submitMessage, placeOrder,
      addProduct, updateProduct, deleteProduct, addCategory, updateCategory, deleteCategory,
      updateOrderStatus, replyToMessage, updateSettings, approveUser
    }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
