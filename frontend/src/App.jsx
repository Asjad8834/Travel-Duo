import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ExportModal from './components/ExportModal';
import AuthModal from './components/AuthModal';
import ToastBanner from './components/ToastBanner';
import StudioPage from './pages/StudioPage';
import ExplorePage from './pages/ExplorePage';
import MyTripsPage from './pages/MyTripsPage';
import PassportPage from './pages/PassportPage';
import SharedTripPage from './pages/SharedTripPage';
import { useAuthStore } from './store/useAuthStore';

export default function App() {
  const initAuth = useAuthStore((s) => s.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#07090f] text-slate-100">
        <Navbar />
        <Routes>
          <Route path="/" element={<StudioPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/trips" element={<MyTripsPage />} />
          <Route path="/passport" element={<PassportPage />} />
          <Route path="/trip/:slug" element={<SharedTripPage />} />
        </Routes>
        <ExportModal />
        <AuthModal />
        <ToastBanner />
      </div>
    </BrowserRouter>
  );
}
