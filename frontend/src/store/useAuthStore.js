import { create } from 'zustand';
import { authApi, adminApi } from '../services/api';

export const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('td_token') || null,
  loading: true,
  authModalOpen: false,
  authModalMode: 'login',
  authModalReason: '',

  openAuthModal: (opts) => {
    const safe = opts && typeof opts === 'object' && !('nativeEvent' in opts) ? opts : {};
    set({
      authModalOpen: true,
      authModalMode: safe.mode || 'login',
      authModalReason: safe.reason || '',
    });
  },
  closeAuthModal: () => set({ authModalOpen: false, authModalReason: '' }),

  initAuth: async () => {
    const token = localStorage.getItem('td_token');
    if (!token) {
      set({ loading: false });
      return;
    }
    try {
      const { user } = await authApi.me();
      set({ user, token, loading: false });
    } catch {
      localStorage.removeItem('td_token');
      set({ user: null, token: null, loading: false });
    }
  },

  login: async (email, password) => {
    const { token, user } = await authApi.login({ email, password });
    localStorage.setItem('td_token', token);
    set({ user, token, authModalOpen: false, authModalReason: '' });
    return user;
  },

  adminLogin: async (email, password) => {
    const { token, user } = await adminApi.login({ email, password });
    localStorage.setItem('td_token', token);
    set({ user, token, authModalOpen: false, authModalReason: '' });
    return user;
  },

  register: async (payload) => {
    const res = await authApi.register(payload);
    if (res.token && res.user) {
      localStorage.setItem('td_token', res.token);
      set({ user: res.user, token: res.token, authModalOpen: false, authModalReason: '' });
    }
    return res;
  },

  verifyOtp: async (email, otp) => {
    const { token, user } = await authApi.verifyOtp({ email, otp });
    localStorage.setItem('td_token', token);
    set({ user, token, authModalOpen: false, authModalReason: '' });
    return user;
  },

  resendOtp: async (email) => {
    return authApi.resendOtp({ email });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    localStorage.removeItem('td_token');
    set({ user: null, token: null });
  },
}));
