// src/App.js
import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";

import HomePage from "./pages/HomePage";
import DownloadPage from "./pages/DownloadPage";
import PlanPage from "./pages/PlanPage";
import InvitePage from "./pages/InvitePage";
import PaymentSuccessPage from "./pages/PaymentSuccessPage";
import Layout from "./components/Layout";
import ThumbnailGenerator from "./components/ThumbnailGenerator";
import LegalPage from "./pages/LegalPage";
import AiStudio from "./pages/AiStudio";
import DmcaPage from "./pages/DmcaPage";
import { PremiumModalProvider } from "./context/PremiumModalContext";
// admin layout + admin pages (phase 1)
import AdminLayout from "./components/admin/AdminLayout";
import Overview from "./pages/admin/Overview";
import Users from "./pages/admin/Users";
import Downloads from "./pages/admin/Downloads";
import Referrals from "./pages/admin/Referrals";
import Settings from "./pages/admin/Settings";
import { DownloadsProvider } from "./context/DownloadsContext";
import ProtectedRoute from "./components/ProtectedRoute";

/**
 * ADMIN_EMAILS: a comma-separated env variable, defaults to your email if not set.
 * Keep this at module top so it's available to components below.
 */
const ADMIN_EMAILS = (process.env.REACT_APP_ADMIN_EMAILS || "michaelonudavid13@gmail.com")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * AppWrapper runs inside the Router so useLocation() works.
 * It provides app-level providers (PremiumModalProvider, DownloadsProvider),
 * and renders the Layout + Routes.
 */
function AppWrapper() {
  const location = useLocation();
  const showTime = location.pathname === "/"; // homepage shows clock

  return (
    <PremiumModalProvider>
      <DownloadsProvider>
        <Layout showTime={showTime}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/download" element={<DownloadPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/invite" element={<InvitePage />} />
            <Route path="/payment-success" element={<PaymentSuccessPage />} />
            <Route path="/thumbnail-generator" element={<ThumbnailGenerator />} />
            <Route path="/ai-studio" element={<AiStudio />} />
            <Route path="/legal" element={<LegalPage />} />
            <Route path="/dmca" element={<DmcaPage />} />

            {/* Admin area (protected). AdminLayout should use <Outlet /> */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute adminEmails={ADMIN_EMAILS}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<Overview />} />
              <Route path="users" element={<Users />} />
              <Route path="downloads" element={<Downloads />} />
              <Route path="referrals" element={<Referrals />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Backwards-compat / redirects */}
            <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
            <Route path="/privacy" element={<Navigate to="/legal" replace />} />
            <Route path="/contact" element={<Navigate to="/legal#contact" replace />} />
          </Routes>
        </Layout>
      </DownloadsProvider>
    </PremiumModalProvider>
  );
}

export default function App() {
  return (
    <Router>
      <AppWrapper />
    </Router>
  );
}
