import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import { StormList, StormDetail } from './pages/StormEvents';
import ServiceAreas from './pages/ServiceAreas';
import { AdList, AdDetail } from './pages/AdLibrary';
import { CampaignList, CampaignDetail } from './pages/Campaigns';
import Performance from './pages/Performance';
import Integrations from './pages/Integrations';
import Settings from './pages/Settings';
import AdminOverview from './pages/admin/AdminOverview';
import { AdminUserList, AdminUserDetail } from './pages/admin/AdminUsers';
import AdminSettings from './pages/admin/AdminSettings';
import AdminActivity from './pages/admin/AdminActivity';
import LandingPage from './pages/LandingPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-gray-400">Loading...</div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (!['admin', 'superadmin'].includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

      {/* Admin routes */}
      <Route path="/admin" element={<AdminRoute><AdminLayout><AdminOverview /></AdminLayout></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><AdminLayout><AdminUserList /></AdminLayout></AdminRoute>} />
      <Route path="/admin/users/:id" element={<AdminRoute><AdminLayout><AdminUserDetail /></AdminLayout></AdminRoute>} />
      <Route path="/admin/settings" element={<AdminRoute><AdminLayout><AdminSettings /></AdminLayout></AdminRoute>} />
      <Route path="/admin/activity" element={<AdminRoute><AdminLayout><AdminActivity /></AdminLayout></AdminRoute>} />

      <Route
        path="/onboarding"
        element={<ProtectedRoute><Onboarding /></ProtectedRoute>}
      />

      <Route
        path="/dashboard"
        element={<ProtectedRoute><Layout><Dashboard /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/storms"
        element={<ProtectedRoute><Layout><StormList /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/storms/:id"
        element={<ProtectedRoute><Layout><StormDetail /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/service-areas"
        element={<ProtectedRoute><Layout><ServiceAreas /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/ads"
        element={<ProtectedRoute><Layout><AdList /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/ads/:id"
        element={<ProtectedRoute><Layout><AdDetail /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/campaigns"
        element={<ProtectedRoute><Layout><CampaignList /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/campaigns/:id"
        element={<ProtectedRoute><Layout><CampaignDetail /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/metrics"
        element={<ProtectedRoute><Layout><Performance /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/accounts"
        element={<ProtectedRoute><Layout><Integrations /></Layout></ProtectedRoute>}
      />
      <Route
        path="/dashboard/settings"
        element={<ProtectedRoute><Layout><Settings /></Layout></ProtectedRoute>}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
