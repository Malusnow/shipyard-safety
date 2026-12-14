import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface AuthState {
  token: string | null;
  setToken: (token: string | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist((set) => ({ token: null, setToken: (token) => set({ token }) }), {
    name: 'shipyard-auth',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ token }) => ({ token }),
  }),
);
