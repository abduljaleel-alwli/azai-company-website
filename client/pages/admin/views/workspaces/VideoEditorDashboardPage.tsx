import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { StaffWorkspaceView } from '@client/pages/staff/StaffWorkspaceView';

export const VideoEditorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  if (user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
    return <Navigate to="/editor/dashboard" replace />;
  }
  return <StaffWorkspaceView role="VIDEO_EDITOR" />;
};
