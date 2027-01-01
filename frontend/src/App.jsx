import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import ExportModal from './components/ExportModal';
import AuthModal from './components/AuthModal';
import ToastBanner from './components/ToastBanner';
import StudioPage from './pages/StudioPage';
import ExplorePage from './pages/ExplorePage';
import MyTripsPage from './pages/MyTripsPage';
import PassportPage from './pages/PassportPage';
import SharedTripPage from './pages/SharedTripPage';
import AdminPage from './pages/AdminPage';
import { useAuthStore } from './store/useAuthStore';
import { warmupBackend } from './services/api';

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#07090f] text-slate-100">
      {!isAdminRoute && <Navbar />}
      <Routes>
        <Route path="/" element={<StudioPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/trips" element={<MyTripsPage />} />
        <Route path="/passport" element={<PassportPage />} />
        <Route path="/trip/:slug" element={<SharedTripPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
      {!isAdminRoute && <ExportModal />}
      {!isAdminRoute && <AuthModal />}
      <ToastBanner />
    </div>
  );
}

export default function App() {
  const initAuth = useAuthStore((s) => s.initAuth);

  useEffect(() => {
    warmupBackend();
    initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
