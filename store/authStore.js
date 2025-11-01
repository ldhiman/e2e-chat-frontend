import { create } from "zustand";
import { persist } from "zustand/middleware";
import api from "@/lib/axios";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      hydrated: false,
      loadingUser: false,

      // Set authentication data
      setAuth: ({ user, accessToken, refreshToken }) =>
        set({ user, accessToken, refreshToken }),

      // Logout and clear state
      logout: () => {
        set({ user: null, accessToken: null, refreshToken: null });
      },

      // Internal helper to mark hydration complete
      setHydrated: (val) => set({ hydrated: val }),

      // ✅ Fetch user profile from API if not available locally
      loadUserFromAPI: async () => {
        const { accessToken, user } = get();
        if (user || !accessToken) return; // already loaded or no token

        try {
          set({ loadingUser: true });
          const { data } = await api.get("/auth/me", {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          set({ user: data });
        } catch (err) {
          console.warn("Failed to load user from API:", err);
          get().logout(); // clear invalid session
        } finally {
          set({ loadingUser: false });
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);
