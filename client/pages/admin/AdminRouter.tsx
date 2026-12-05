import React, { Suspense } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AdminLayout } from './layouts/AdminLayout';
import { DomainRouteGuard } from './components/DomainRouteGuard';
import { NotFoundPage } from '@client/pages/errors';
import { RouteFallback } from '@client/components/RouteFallback';
import { useAuth } from '@client/context/AuthContext';

const Overview = React.lazy(() => import('./views/Overview').then(m => ({ default: m.Overview })));
const StoreAnalyticsPage = React.lazy(() => import('./views/StoreAnalyticsPage').then(m => ({ default: m.StoreAnalyticsPage })));
const LmsAnalyticsPage = React.lazy(() => import('./views/LmsAnalyticsPage').then(m => ({ default: m.LmsAnalyticsPage })));
const Orders = React.lazy(() => import('./views/Orders').then(m => ({ default: m.Orders })));
const CustomersPage = React.lazy(() => import('./views/CustomersPage').then(m => ({ default: m.CustomersPage })));
const EmployeesPage = React.lazy(() => import('./views/hr/EmployeesPage').then(m => ({ default: m.EmployeesPage })));
const CustomerDataDirectoryPage = React.lazy(() => import('./views/CustomerDataDirectoryPage').then(m => ({ default: m.CustomerDataDirectoryPage })));
const CustomerDetailPage = React.lazy(() => import('./views/CustomerDetailPage').then(m => ({ default: m.CustomerDetailPage })));
const Products = React.lazy(() => import('./views/ProductsTab').then(m => ({ default: m.ProductsTab })));
const ProductFormPage = React.lazy(() => import('./views/ProductFormPage').then(m => ({ default: m.ProductFormPage })));
const Categories = React.lazy(() => import('./views/CategoriesTab').then(m => ({ default: m.CategoriesTab })));
const Users = React.lazy(() => import('./views/Users').then(m => ({ default: m.Users })));
const Offers = React.lazy(() => import('./views/OffersTab').then(m => ({ default: m.OffersTab })));
const Messages = React.lazy(() => import('./views/MessagesTab').then(m => ({ default: m.MessagesTab })));
const Portfolio = React.lazy(() => import('./views/PortfolioTab').then(m => ({ default: m.PortfolioTab })));
const PortfolioFormPage = React.lazy(() => import('./views/PortfolioFormPage').then(m => ({ default: m.PortfolioFormPage })));
const Finance = React.lazy(() => import('./views/FinanceTab').then(m => ({ default: m.FinanceTab })));
const InvoiceDetails = React.lazy(() => import('./views/InvoiceDetails').then(m => ({ default: m.InvoiceDetails })));
const SocialMedia = React.lazy(() => import('./views/SocialMediaTab').then(m => ({ default: m.SocialMediaTab })));
const Coupons = React.lazy(() => import('./views/CouponsTab').then(m => ({ default: m.CouponsTab })));
const SettingsLayout = React.lazy(() => import('./views/settings/SettingsLayout').then(m => ({ default: m.SettingsLayout })));
const BasicInfo = React.lazy(() => import('./views/settings/BasicInfo').then(m => ({ default: m.BasicInfo })));
const Appearance = React.lazy(() => import('./views/settings/Appearance').then(m => ({ default: m.Appearance })));
const ControlCenter = React.lazy(() => import('./views/settings/ControlCenter').then(m => ({ default: m.ControlCenter })));
const TaxTab = React.lazy(() => import('./views/settings/TaxTab').then(m => ({ default: m.TaxTab })));
const PaymentGateways = React.lazy(() => import('./views/settings/PaymentGateways').then(m => ({ default: m.PaymentGateways })));
const SeoIntegration = React.lazy(() => import('./views/settings/SeoIntegration').then(m => ({ default: m.SeoIntegration })));
const Infrastructure = React.lazy(() => import('./views/settings/Infrastructure').then(m => ({ default: m.Infrastructure })));
const ActivityLogPage = React.lazy(() => import('./views/ActivityLogPage').then(m => ({ default: m.ActivityLogPage })));
const Profile = React.lazy(() => import('./views/Profile').then(m => ({ default: m.Profile })));
const ActivityLogDetailPage = React.lazy(() => import('./views/ActivityLogDetailPage').then(m => ({ default: m.ActivityLogDetailPage })));
const PublishingSchedulePage = React.lazy(() => import('./views/scheduling/PublishingSchedulePage').then(m => ({ default: m.PublishingSchedulePage })));

// Staff Dedicated Workspaces
const DesignerDashboardPage = React.lazy(() => import('./views/workspaces/DesignerDashboardPage').then(m => ({ default: m.DesignerDashboardPage })));
const VideoEditorDashboardPage = React.lazy(() => import('./views/workspaces/VideoEditorDashboardPage').then(m => ({ default: m.VideoEditorDashboardPage })));
const ContentWriterDashboardPage = React.lazy(() => import('./views/workspaces/ContentWriterDashboardPage').then(m => ({ default: m.ContentWriterDashboardPage })));
const AdsSpecialistDashboardPage = React.lazy(() => import('./views/workspaces/AdsSpecialistDashboardPage').then(m => ({ default: m.AdsSpecialistDashboardPage })));
const PermissionsManagerPage = React.lazy(() => import('./views/PermissionsManagerPage').then(m => ({ default: m.PermissionsManagerPage })));
const StaffReportsPage = React.lazy(() => import('./views/StaffReportsPage').then(m => ({ default: m.StaffReportsPage })));

// Sub-Domain 1: Curriculum & Courses
const CurriculumLayout = React.lazy(() => import('./views/lms/curriculum/CurriculumLayout').then(m => ({ default: m.CurriculumLayout })));
const CurriculumManagementView = React.lazy(() => import('./views/lms/curriculum/CurriculumManagementView').then(m => ({ default: m.CurriculumManagementView })));
const TrackBuilderPage = React.lazy(() => import('./views/lms/curriculum/pages/TrackBuilderPage').then(m => ({ default: m.TrackBuilderPage })));
const QuizManagerPage = React.lazy(() => import('./views/lms/curriculum/pages/QuizManagerPage').then(m => ({ default: m.QuizManagerPage })));
const CertificateTemplatesPage = React.lazy(() => import('./views/lms/curriculum/pages/CertificateTemplatesPage').then(m => ({ default: m.CertificateTemplatesPage })));
const CourseReviewsManagementView = React.lazy(() => import('./views/lms/reviews/CourseReviewsManagementView').then(m => ({ default: m.CourseReviewsManagementView })));

// Sub-Domain 2: VaaS Video Streaming Engine
const VaasLayout = React.lazy(() => import('./views/lms/vaas/VaasLayout').then(m => ({ default: m.VaasLayout })));
const ProviderConfigPage = React.lazy(() => import('./views/lms/vaas/pages/ProviderConfigPage').then(m => ({ default: m.ProviderConfigPage })));
const WatermarkingRulesPage = React.lazy(() => import('./views/lms/vaas/pages/WatermarkingRulesPage').then(m => ({ default: m.WatermarkingRulesPage })));

// Sub-Domain 3: Real-Time Sessions & Security Guards
const SessionsLayout = React.lazy(() => import('./views/lms/sessions/SessionsLayout').then(m => ({ default: m.SessionsLayout })));
const ActiveStreamsPage = React.lazy(() => import('./views/lms/sessions/pages/ActiveStreamsPage').then(m => ({ default: m.ActiveStreamsPage })));
const DeviceLimitsPage = React.lazy(() => import('./views/lms/sessions/pages/DeviceLimitsPage').then(m => ({ default: m.DeviceLimitsPage })));
const SessionRevocationsPage = React.lazy(() => import('./views/lms/sessions/pages/SessionRevocationsPage').then(m => ({ default: m.SessionRevocationsPage })));
const IpAlertsPage = React.lazy(() => import('./views/lms/sessions/pages/IpAlertsPage').then(m => ({ default: m.IpAlertsPage })));

// Sub-Domain 5: Digital Asset Repository
const PlatformAssetsView = React.lazy(() => import('./views/lms/assets/PlatformAssetsView').then(m => ({ default: m.PlatformAssetsView })));
const BunnyStreamAssetsView = React.lazy(() => import('./views/lms/assets/BunnyStreamAssetsView').then(m => ({ default: m.BunnyStreamAssetsView })));

// Sub-Domain 6: Student Entitlements & Access Rights
const EntitlementsView = React.lazy(() => import('./views/lms/entitlements/EntitlementsView').then(m => ({ default: m.EntitlementsView })));

const FallbackLoader = () => <RouteFallback variant="admin" />;

const AdminIndexRoute: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'DESIGNER') {
    return <Navigate to="/designer/dashboard" replace />;
  }
  if (user?.role === 'VIDEO_EDITOR') {
    return <Navigate to="/editor/dashboard" replace />;
  }
  if (user?.role === 'CONTENT_WRITER') {
    return <Navigate to="/writer/dashboard" replace />;
  }
  if (user?.role === 'ADS_SPECIALIST') {
    return <Navigate to="/ads/dashboard" replace />;
  }
  return <Overview />;
};

export const AdminRouter = () => {
  return (
    <Routes>
      <Route path="/" element={<AdminLayout />}>
        {/* Global Executive Overview or Staff Landing */}
        <Route index element={
           <Suspense fallback={<FallbackLoader />}>
              <AdminIndexRoute />
           </Suspense>
        } />
        
        {/* DOMAIN 1: E-Commerce / Store Management Routes */}
        <Route path="store-analytics" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:finance:read">
            <Suspense fallback={<FallbackLoader />}><StoreAnalyticsPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="orders" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:orders:manage">
            <Suspense fallback={<FallbackLoader />}><Orders /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="customers" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:customers:manage">
            <Suspense fallback={<FallbackLoader />}><CustomersPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="clients" element={<Navigate to="../customers" replace />} />

        {/* HR, Payroll & Attendance Domain Routes */}
        <Route path="employees" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:employees:manage">
            <Suspense fallback={<FallbackLoader />}><EmployeesPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="employees/:id" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:employees:manage">
            <Suspense fallback={<FallbackLoader />}><EmployeesPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="staff" element={<Navigate to="../employees" replace />} />
        <Route path="hr" element={<Navigate to="../employees" replace />} />

        {/* Staff Role Dedicated Workspaces */}
        <Route path="designer-dashboard" element={
          <DomainRouteGuard domain="STORE" requiredPermission="workspace:designer:read">
            <Suspense fallback={<FallbackLoader />}><DesignerDashboardPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="editor-dashboard" element={
          <DomainRouteGuard domain="STORE" requiredPermission="workspace:editor:read">
            <Suspense fallback={<FallbackLoader />}><VideoEditorDashboardPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="writer-dashboard" element={
          <DomainRouteGuard domain="STORE" requiredPermission="workspace:writer:read">
            <Suspense fallback={<FallbackLoader />}><ContentWriterDashboardPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="ads-dashboard" element={
          <DomainRouteGuard domain="STORE" requiredPermission="workspace:ads:read">
            <Suspense fallback={<FallbackLoader />}><AdsSpecialistDashboardPage /></Suspense>
          </DomainRouteGuard>
        } />

        <Route path="customer-data" element={
          <DomainRouteGuard domain="STORE" requiredPermission="content:data:read">
            <Suspense fallback={<FallbackLoader />}><CustomerDataDirectoryPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="customer-data/:id" element={
          <DomainRouteGuard domain="STORE" requiredPermission="content:data:read">
            <Suspense fallback={<FallbackLoader />}><CustomerDetailPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="publishing-schedule" element={
          <DomainRouteGuard domain="STORE" requiredPermission="content:data:read">
            <Suspense fallback={<FallbackLoader />}><PublishingSchedulePage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="staff-reports" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:employees:manage">
            <Suspense fallback={<FallbackLoader />}><StaffReportsPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="reports" element={<Navigate to="../staff-reports" replace />} />
        <Route path="products" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:products:manage">
            <Suspense fallback={<FallbackLoader />}><Products /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="products/new" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:products:manage">
            <Suspense fallback={<FallbackLoader />}><ProductFormPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="products/:id/edit" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:products:manage">
            <Suspense fallback={<FallbackLoader />}><ProductFormPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="categories" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:categories:manage">
            <Suspense fallback={<FallbackLoader />}><Categories /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="offers" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:offers:manage">
            <Suspense fallback={<FallbackLoader />}><Offers /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="coupons" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:coupons:manage">
            <Suspense fallback={<FallbackLoader />}><Coupons /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="finance" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:finance:read">
            <Suspense fallback={<FallbackLoader />}><Finance /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="invoice/:id" element={
          <DomainRouteGuard domain="STORE" requiredPermission="store:finance:read">
            <Suspense fallback={<FallbackLoader />}><InvoiceDetails /></Suspense>
          </DomainRouteGuard>
        } />

        {/* Root LMS fallback redirect */}
        <Route path="lms" element={<Navigate to="lms/curriculum" replace />} />

        {/* LMS Intelligence Dashboard Route */}
        <Route path="lms-analytics" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:analytics:read">
            <Suspense fallback={<FallbackLoader />}><LmsAnalyticsPage /></Suspense>
          </DomainRouteGuard>
        } />

        {/* LMS Sub-Domain 1: Curriculum & Courses */}
        <Route path="lms/curriculum" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:courses:manage">
            <Suspense fallback={<FallbackLoader />}><CurriculumLayout /></Suspense>
          </DomainRouteGuard>
        }>
          <Route index element={<Navigate to="tree" replace />} />
          <Route path="tree" element={<Suspense fallback={<FallbackLoader />}><CurriculumManagementView /></Suspense>} />
          <Route path="tracks" element={<Suspense fallback={<FallbackLoader />}><TrackBuilderPage /></Suspense>} />
          <Route path="quizzes" element={<Suspense fallback={<FallbackLoader />}><QuizManagerPage /></Suspense>} />
          <Route path="certificates" element={<Suspense fallback={<FallbackLoader />}><CertificateTemplatesPage /></Suspense>} />
          <Route path="reviews" element={<Suspense fallback={<FallbackLoader />}><CourseReviewsManagementView /></Suspense>} />
        </Route>

        {/* LMS Sub-Domain 2: VaaS Video Streaming Engine */}
        <Route path="lms/vaas" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:vaas:manage">
            <Suspense fallback={<FallbackLoader />}><VaasLayout /></Suspense>
          </DomainRouteGuard>
        }>
          <Route index element={<Navigate to="providers-networks" replace />} />
          <Route path="providers-networks" element={<Suspense fallback={<FallbackLoader />}><ProviderConfigPage /></Suspense>} />
          <Route path="watermark-rules" element={<Suspense fallback={<FallbackLoader />}><WatermarkingRulesPage /></Suspense>} />
          <Route path="providers" element={<Navigate to="../providers-networks" replace />} />
          <Route path="watermarking" element={<Navigate to="../watermark-rules" replace />} />
        </Route>

        {/* LMS Sub-Domain 3: Real-Time Sessions & Security Guards */}
        <Route path="lms/sessions-security" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:sessions:revoke">
            <Suspense fallback={<FallbackLoader />}><SessionsLayout /></Suspense>
          </DomainRouteGuard>
        }>
          <Route index element={<Navigate to="active-sessions" replace />} />
          <Route path="active-sessions" element={<Suspense fallback={<FallbackLoader />}><ActiveStreamsPage /></Suspense>} />
          <Route path="device-limits" element={<Suspense fallback={<FallbackLoader />}><DeviceLimitsPage /></Suspense>} />
          <Route path="suspicious-logs" element={<Suspense fallback={<FallbackLoader />}><SessionRevocationsPage /></Suspense>} />
          <Route path="geo-hopping-alerts" element={<Suspense fallback={<FallbackLoader />}><IpAlertsPage /></Suspense>} />
        </Route>
        <Route path="lms/sessions/*" element={<Navigate to="lms/sessions-security/active-sessions" replace />} />

        {/* LMS Sub-Domain 5: Digital Asset Repository */}
        <Route path="lms/assets" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:assets:manage">
            <Outlet />
          </DomainRouteGuard>
        }>
          <Route index element={<Navigate to="platform" replace />} />
          <Route path="platform" element={<Suspense fallback={<FallbackLoader />}><PlatformAssetsView /></Suspense>} />
          <Route path="bunny" element={<Suspense fallback={<FallbackLoader />}><BunnyStreamAssetsView /></Suspense>} />
        </Route>

        {/* LMS Sub-Domain 6: Student Entitlements & Access Rights */}
        <Route path="lms/entitlements" element={
          <DomainRouteGuard domain="LMS" requiredPermission="lms:entitlements:manage">
            <Suspense fallback={<FallbackLoader />}><EntitlementsView /></Suspense>
          </DomainRouteGuard>
        } />

        {/* DOMAIN 3: Global System & Platform Settings Routes */}
        <Route path="permissions" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:rbac:manage">
            <Suspense fallback={<FallbackLoader />}><PermissionsManagerPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="users" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:users:manage">
            <Suspense fallback={<FallbackLoader />}><Users /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="messages" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:users:manage">
            <Suspense fallback={<FallbackLoader />}><Messages /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="portfolio" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:config:write">
            <Suspense fallback={<FallbackLoader />}><Portfolio /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="portfolio/new" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:config:write">
            <Suspense fallback={<FallbackLoader />}><PortfolioFormPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="portfolio/:id/edit" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:config:write">
            <Suspense fallback={<FallbackLoader />}><PortfolioFormPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="social" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:config:write">
            <Suspense fallback={<FallbackLoader />}><SocialMedia /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="profile" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:users:manage">
            <Suspense fallback={<FallbackLoader />}><Profile /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="activity" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:logs:read">
            <Suspense fallback={<FallbackLoader />}><ActivityLogPage /></Suspense>
          </DomainRouteGuard>
        } />
        <Route path="activity/:id" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:logs:read">
            <Suspense fallback={<FallbackLoader />}><ActivityLogDetailPage /></Suspense>
          </DomainRouteGuard>
        } />
        
        <Route path="settings" element={
          <DomainRouteGuard domain="SYSTEM" requiredPermission="system:config:write">
            <Suspense fallback={<FallbackLoader />}><SettingsLayout /></Suspense>
          </DomainRouteGuard>
        }>
          <Route index element={<Navigate to="basic-info" replace />} />
          <Route path="basic-info" element={<Suspense fallback={<FallbackLoader />}><BasicInfo /></Suspense>} />
          <Route path="appearance" element={<Suspense fallback={<FallbackLoader />}><Appearance /></Suspense>} />
          <Route path="control" element={<Suspense fallback={<FallbackLoader />}><ControlCenter /></Suspense>} />
          <Route path="tax" element={<Suspense fallback={<FallbackLoader />}><TaxTab /></Suspense>} />
          <Route path="payment" element={<Suspense fallback={<FallbackLoader />}><PaymentGateways /></Suspense>} />
          <Route path="infrastructure" element={<Suspense fallback={<FallbackLoader />}><Infrastructure /></Suspense>} />
          <Route path="seo" element={<Suspense fallback={<FallbackLoader />}><SeoIntegration /></Suspense>} />
        </Route>

        {/* Alias and Fallback Redirects for Legacy / Alternate URLs */}
        <Route path="activity-log" element={<Navigate to="../activity" replace />} />
        <Route path="activity-log/:id" element={<Navigate to="../activity" replace />} />
        <Route path="upgrades" element={<Navigate to="../lms/entitlements" replace />} />
        <Route path="domain/lms/curriculum" element={<Navigate to="../../lms/curriculum" replace />} />
        
        <Route path="*" element={<NotFoundPage scope="admin" />} />
      </Route>
    </Routes>
  );
};
