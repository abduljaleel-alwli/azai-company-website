import React from 'react';
import { StaffPortalLayout } from './StaffPortalLayout';
import { StaffWorkspaceView } from './StaffWorkspaceView';
import { Route, Routes } from 'react-router-dom';

export const DesignerPortal: React.FC = () => {
  return (
    <Routes>
      <Route element={<StaffPortalLayout requiredRole="DESIGNER" />}>
        <Route index element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="dashboard" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="clients" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="designs" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="archive" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="daily-report" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="schedule" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="client/:clientId" element={<StaffWorkspaceView role="DESIGNER" />} />
        <Route path="deliveries" element={<StaffWorkspaceView role="DESIGNER" />} />
      </Route>
    </Routes>
  );
};
