import React from 'react';
import { StaffPortalLayout } from './StaffPortalLayout';
import { StaffWorkspaceView } from './StaffWorkspaceView';
import { Route, Routes } from 'react-router-dom';

export const EditorPortal: React.FC = () => {
  return (
    <Routes>
      <Route element={<StaffPortalLayout requiredRole="VIDEO_EDITOR" />}>
        <Route index element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="dashboard" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="clients" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="reels" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="archive" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="daily-report" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="schedule" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
        <Route path="client/:clientId" element={<StaffWorkspaceView role="VIDEO_EDITOR" />} />
      </Route>
    </Routes>
  );
};
