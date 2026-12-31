import { create } from 'zustand';
import { authApi } from '../services/api';

export const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('td_token') || null,
  loading: true,
  authModalOpen: false,

  openAuthModal: () => set({ authModalOpen: true }),
  closeAuthModal: () => set({ authModalOpen: false }),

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
    set({ user, token, authModalOpen: false });
    return user;
  },

  register: async (payload) => {
    const { token, user } = await authApi.register(payload);
    localStorage.setItem('td_token', token);
    set({ user, token, authModalOpen: false });
    return user;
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
