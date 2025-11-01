import axios from "axios";
import { useAuthStore } from "@/store/authStore";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

// === Request Interceptor ===
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// === Response Interceptor ===
let isRefreshing = false;
let refreshSubscribers = [];

// Helper: queue failed requests while refresh in progress
function subscribeTokenRefresh(cb) {
  refreshSubscribers.push(cb);
}

function onRrefreshed(newToken) {
  refreshSubscribers.forEach((cb) => cb(newToken));
  refreshSubscribers = [];
}

// === Response Interceptor ===
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;
    const authStore = useAuthStore.getState();

    // If unauthorized and not already retried
    if (response?.status === 401 && !config._retry) {
      config._retry = true;

      // Prevent parallel refreshes
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((newToken) => {
            config.headers.Authorization = `Bearer ${newToken}`;
            resolve(api(config));
          });
        });
      }

      isRefreshing = true;

      try {
        const refreshToken =
          authStore.refreshToken || localStorage.getItem("refreshToken");
        if (!refreshToken) throw new Error("No refresh token");

        const { data } = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
          { refreshToken }
        );

        const newAccessToken = data.token;
        const newRefreshToken = data.refreshToken;

        // Update Zustand and localStorage
        authStore.setAuth({
          user: authStore.user,
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        });

        localStorage.setItem("accessToken", newAccessToken);
        localStorage.setItem("refreshToken", newRefreshToken);

        // Notify queued requests
        onRrefreshed(newAccessToken);
        isRefreshing = false;

        // Retry the original request
        config.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(config);
      } catch (err) {
        console.error("Token refresh failed:", err);
        isRefreshing = false;
        authStore.logout();
        localStorage.clear();
        window.location.href = "/login";
        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
