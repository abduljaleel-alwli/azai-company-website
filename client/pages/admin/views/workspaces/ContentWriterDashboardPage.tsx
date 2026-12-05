import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { StaffWorkspaceView } from '@client/pages/staff/StaffWorkspaceView';

export const ContentWriterDashboardPage: React.FC = () => {
  const { user } = useAuth();
  if (user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
    return <Navigate to="/writer/dashboard" replace />;
  }
  return <StaffWorkspaceView role="CONTENT_WRITER" />;
};
