import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { RouteFallback } from '@client/components/RouteFallback';
import { NotFoundPage } from '@client/pages/errors';

const ClientLayout = React.lazy(() => import('./ClientLayout').then(m => ({ default: m.ClientLayout })));
const MyOrders = React.lazy(() => import('./MyOrders').then(m => ({ default: m.MyOrders })));
const MyCourses = React.lazy(() => import('./MyCourses').then(m => ({ default: m.MyCourses })));
const MyAccount = React.lazy(() => import('./MyAccount').then(m => ({ default: m.MyAccount })));
const MyCertificates = React.lazy(() => import('./MyCertificates').then(m => ({ default: m.MyCertificates })));
const ClientPublishingScheduleView = React.lazy(() => import('./ClientPublishingScheduleView').then(m => ({ default: m.ClientPublishingScheduleView })));

export const ClientRouter: React.FC = () => {
    return (
        <Suspense fallback={<RouteFallback variant="dashboard" />}>
            <Routes>
                <Route element={<ClientLayout />}>
                    <Route path="/" element={<Navigate to="schedule" replace />} />
                    <Route path="schedule" element={<Suspense fallback={<RouteFallback variant="inline" />}><ClientPublishingScheduleView /></Suspense>} />
                    <Route path="orders" element={<Suspense fallback={<RouteFallback variant="inline" />}><MyOrders /></Suspense>} />
                    <Route path="courses" element={<Suspense fallback={<RouteFallback variant="inline" />}><MyCourses /></Suspense>} />
                    <Route path="my-learning" element={<Navigate to="/dashboard/courses" replace />} />
                    <Route path="learning" element={<Navigate to="/dashboard/courses" replace />} />
                    <Route path="mycourses" element={<Navigate to="/dashboard/courses" replace />} />
                    <Route path="certificates" element={<Suspense fallback={<RouteFallback variant="inline" />}><MyCertificates /></Suspense>} />
                    <Route path="account" element={<Suspense fallback={<RouteFallback variant="inline" />}><MyAccount /></Suspense>} />
                    <Route path="*" element={<NotFoundPage scope="dashboard" />} />
                </Route>
            </Routes>
        </Suspense>
    );
};
