import React from 'react';
import { StaffPortalLayout } from './StaffPortalLayout';
import { StaffWorkspaceView } from './StaffWorkspaceView';
import { Route, Routes } from 'react-router-dom';

export const AdsPortal: React.FC = () => {
  return (
    <Routes>
      <Route element={<StaffPortalLayout requiredRole="ADS_SPECIALIST" />}>
        <Route index element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="dashboard" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="clients" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="campaigns" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="daily-report" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="schedule" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="archive" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
        <Route path="client/:clientId" element={<StaffWorkspaceView role="ADS_SPECIALIST" />} />
      </Route>
    </Routes>
  );
};
