import React from 'react';
import { StaffPortalLayout } from './StaffPortalLayout';
import { StaffWorkspaceView } from './StaffWorkspaceView';
import { Route, Routes } from 'react-router-dom';

export const WriterPortal: React.FC = () => {
  return (
    <Routes>
      <Route element={<StaffPortalLayout requiredRole="CONTENT_WRITER" />}>
        <Route index element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="dashboard" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="clients" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="schedule" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="crud" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="daily-report" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="archive" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="client/:clientId" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="copies" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
        <Route path="captions" element={<StaffWorkspaceView role="CONTENT_WRITER" />} />
      </Route>
    </Routes>
  );
};
