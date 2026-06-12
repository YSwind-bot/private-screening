import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UserState {
  userId: string | null;
  username: string | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (userId: string, username: string, token: string) => void;
  logout: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      userId: null,
      username: null,
      token: null,
      isAuthenticated: false,
      login: (userId: string, username: string, token: string) =>
        set({ userId, username, token, isAuthenticated: true }),
      logout: () =>
        set({ userId: null, username: null, token: null, isAuthenticated: false }),
    }),
    {
      name: 'user-storage',
    },
  ),
);
