/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '@client/context/AuthContext';
import { StoreProvider } from '@client/context/StoreContext';
import { UiProvider } from '@client/context/UiContext';
import { ErrorBoundary } from '@client/components/ErrorBoundary';
import { Navbar } from '@client/components/Navbar';
import { Footer } from '@client/components/Footer';
import { RouteFallback } from '@client/components/RouteFallback';
import { UserRole } from '@shared/types';
import { GlobalSettings } from '@client/components/GlobalSettings';
import { storeService } from '@client/services/storeService';
import { RouteMetadataManager } from '@client/components/RouteMetadataManager';
import { CheckoutLayout } from '@client/layouts/CheckoutLayout';
import { WhatsAppWidget } from '@client/components/WhatsAppWidget';
import { SWRConfig } from 'swr';
import { globalSWRConfiguration } from '@client/lib/swrConfig';

import { Home } from '@client/pages/public/Home';
const Shop = React.lazy(() => import('@client/pages/public/Shop').then(m => ({ default: m.Shop })));
const ProductDetail = React.lazy(() => import('@client/pages/public/ProductDetail').then(m => ({ default: m.ProductDetail })));
const Cart = React.lazy(() => import('@client/pages/public/Cart').then(m => ({ default: m.Cart })));
const Checkout = React.lazy(() => import('@client/pages/public/Checkout').then(m => ({ default: m.Checkout })));
const Thanks = React.lazy(() => import('@client/pages/public/Thanks').then(m => ({ default: m.Thanks })));
const Offers = React.lazy(() => import('@client/pages/public/Offers').then(m => ({ default: m.Offers })));
const Portfolio = React.lazy(() => import('@client/pages/public/Portfolio').then(m => ({ default: m.Portfolio })));
const Wishlist = React.lazy(() => import('@client/pages/public/Wishlist').then(m => ({ default: m.Wishlist })));
const LmsCourses = React.lazy(() => import('@client/pages/public/LmsCourses').then(m => ({ default: m.LmsCourses })));
const LmsCourseDetail = React.lazy(() => import('@client/pages/public/LmsCourseDetail').then(m => ({ default: m.LmsCourseDetail })));
const Contact = React.lazy(() => import('@client/pages/public/Contact').then(m => ({ default: m.Contact })));
const VerifyCertificate = React.lazy(() => import('@client/pages/public/VerifyCertificate').then(m => ({ default: m.VerifyCertificate })));

// Auth Pages (Code-split from landing route for smaller initial JS payload)
const Login = React.lazy(() => import('@client/pages/auth/Login').then(m => ({ default: m.Login })));
const Register = React.lazy(() => import('@client/pages/auth/Register').then(m => ({ default: m.Register })));
const ForgotPassword = React.lazy(() => import('@client/pages/auth/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = React.lazy(() => import('@client/pages/auth/ResetPassword').then(m => ({ default: m.ResetPassword })));
const VerifyEmail = React.lazy(() => import('@client/pages/auth/VerifyEmail').then(m => ({ default: m.VerifyEmail })));

// Error Pages
import {
  NotFoundPage,
  ForbiddenPage,
  UnauthorizedPage,
  ServerErrorPage,
  MaintenancePage,
  OfflinePage
} from '@client/pages/errors';

// Lazy-loaded Admin & Client Dashboard Routers (Used exclusively for control panel)
const AdminRouter = React.lazy(() => import('@client/pages/admin/AdminRouter').then(m => ({ default: m.AdminRouter })));
const ClientRouter = React.lazy(() => import('@client/pages/client/ClientRouter').then(m => ({ default: m.ClientRouter })));

// Lazy-loaded Standalone Staff Portals (Strict Role Isolation & Zero Client Pollution)
const EditorPortal = React.lazy(() => import('@client/pages/staff/EditorPortal').then(m => ({ default: m.EditorPortal })));
const DesignerPortal = React.lazy(() => import('@client/pages/staff/DesignerPortal').then(m => ({ default: m.DesignerPortal })));
const WriterPortal = React.lazy(() => import('@client/pages/staff/WriterPortal').then(m => ({ default: m.WriterPortal })));
const AdsPortal = React.lazy(() => import('@client/pages/staff/AdsPortal').then(m => ({ default: m.AdsPortal })));

const STAFF_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.DESIGNER,
  UserRole.CONTENT_WRITER,
  UserRole.VIDEO_EDITOR,
  UserRole.ADS_SPECIALIST
];

const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean; requiredRole?: UserRole }> = ({ children, adminOnly, requiredRole }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <RouteFallback variant={adminOnly ? 'admin' : 'dashboard'} />;
  }
  if (!user) {
    return <UnauthorizedPage />;
  }
  if (adminOnly && !STAFF_ROLES.includes(user.role as any)) {
    return <ForbiddenPage requiredRole="صلاحيات الإدارة وفريق العمل (Staff & Admin Access)" />;
  }
  if (requiredRole && user.role !== requiredRole && user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.ADMIN) {
    return <ForbiddenPage requiredRole={`صلاحيات ${requiredRole}`} />;
  }

  return <>{children}</>;
};

const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (user) {
    let targetPath = '/dashboard';
    if (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.ADMIN) {
      targetPath = '/admin';
    } else if (user.role === UserRole.DESIGNER) {
      targetPath = '/designer/dashboard';
    } else if (user.role === UserRole.VIDEO_EDITOR) {
      targetPath = '/editor/dashboard';
    } else if (user.role === UserRole.CONTENT_WRITER) {
      targetPath = '/writer/dashboard';
    } else if (user.role === UserRole.ADS_SPECIALIST) {
      targetPath = '/ads/dashboard';
    }
    return <Navigate to={targetPath} replace />;
  }

  return <>{children}</>;
};

const PageTracker = () => {
  const location = useLocation();
  useEffect(() => {
    storeService.trackVisit(location.pathname, document.referrer);
  }, [location]);
  return null;
};

const PublicLayout = () => {
  return (
    <>
      <Navbar />
      <main className="flex-grow">
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <WhatsAppWidget />
    </>
  );
};

const AppContent: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col font-sans selection:bg-brand-accent/30 selection:text-slate-900" dir="rtl">
      <RouteMetadataManager />
      <PageTracker />
      <Routes>
        {/* Dedicated Staff Workspaces (Strict Structural Isolation & Zero Client Elements) */}
        <Route path="/editor/*" element={
          <ProtectedRoute requiredRole={UserRole.VIDEO_EDITOR}>
            <Suspense fallback={<RouteFallback variant="admin" />}>
              <EditorPortal />
            </Suspense>
          </ProtectedRoute>
        } />
        <Route path="/designer/*" element={
          <ProtectedRoute requiredRole={UserRole.DESIGNER}>
            <Suspense fallback={<RouteFallback variant="admin" />}>
              <DesignerPortal />
            </Suspense>
          </ProtectedRoute>
        } />
        <Route path="/writer/*" element={
          <ProtectedRoute requiredRole={UserRole.CONTENT_WRITER}>
            <Suspense fallback={<RouteFallback variant="admin" />}>
              <WriterPortal />
            </Suspense>
          </ProtectedRoute>
        } />
        <Route path="/ads/*" element={
          <ProtectedRoute requiredRole={UserRole.ADS_SPECIALIST}>
            <Suspense fallback={<RouteFallback variant="admin" />}>
              <AdsPortal />
            </Suspense>
          </ProtectedRoute>
        } />

        {/* Protected Admin Route (Control Panel with Zero-CLS Skeleton) */}
        <Route path="/admin/*" element={
          <ProtectedRoute adminOnly>
            <Suspense fallback={<RouteFallback variant="admin" />}>
              <AdminRouter />
            </Suspense>
          </ProtectedRoute>
        } />

        {/* Dashboard Routes (Clients Only) */}
        <Route path="/dashboard/*" element={
          <ProtectedRoute>
            <Suspense fallback={<RouteFallback variant="dashboard" />}>
              <ClientRouter />
            </Suspense>
          </ProtectedRoute>
        } />

        {/* Standalone Explicit Error Routes */}
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="/401" element={<UnauthorizedPage />} />
        <Route path="/500" element={<ServerErrorPage />} />
        <Route path="/503" element={<MaintenancePage />} />
        <Route path="/offline" element={<OfflinePage />} />

        {/* Isolated Enclosed Checkout Layout (Zero Distraction / No Global Nav & Footer) */}
        <Route element={<CheckoutLayout />}>
          <Route path="/checkout" element={<Suspense fallback={<RouteFallback />}><Checkout /></Suspense>} />
          <Route path="/thanks" element={<Suspense fallback={<RouteFallback />}><Thanks /></Suspense>} />
          <Route path="/thank-you" element={<Suspense fallback={<RouteFallback />}><Thanks /></Suspense>} />
        </Route>

        {/* Public & Auth Routes (Instant SSR & Client Rendering without Fallback delay) */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/courses" element={<LmsCourses />} />
          <Route path="/courses/:slugOrId" element={<LmsCourseDetail />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<GuestOnlyRoute><Login /></GuestOnlyRoute>} />
          <Route path="/register" element={<GuestOnlyRoute><Register /></GuestOnlyRoute>} />
          <Route path="/forgot-password" element={<GuestOnlyRoute><ForgotPassword /></GuestOnlyRoute>} />
          <Route path="/reset-password" element={<GuestOnlyRoute><ResetPassword /></GuestOnlyRoute>} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/verify-certificate" element={<VerifyCertificate />} />
          <Route path="/verify-certificate/:identifier" element={<VerifyCertificate />} />
          <Route path="/contact" element={<Contact />} />
          
          {/* Catch-all 404 Route */}
          <Route path="*" element={<NotFoundPage scope="public" />} />
        </Route>
      </Routes>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <SWRConfig value={globalSWRConfiguration}>
          <UiProvider>
            <AuthProvider>
              <StoreProvider>
                <GlobalSettings>
                  <AppContent />
                </GlobalSettings>
              </StoreProvider>
            </AuthProvider>
          </UiProvider>
        </SWRConfig>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
