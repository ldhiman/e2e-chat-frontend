"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import { useAuthStore } from "@/store/authStore";
import { motion } from "framer-motion";

export default function HomePage() {
  const router = useRouter();
  const { user, token, setAuth, logout } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check token from Zustand or localStorage
    let accessToken = token || localStorage.getItem("accessToken");
    let storedUser = user || JSON.parse(localStorage.getItem("user") || "null");

    if (!accessToken) {
      router.push("/login");
      return;
    }

    // Restore Zustand if empty but data exists
    if (!token && storedUser) {
      setAuth({
        user: storedUser,
        accessToken,
        refreshToken: localStorage.getItem("refreshToken"),
      });
    }

    // Fetch all users (except current)
    async function fetchUsers() {
      try {
        const { data } = await api.get("/users/all", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        console.log("Fetched users:", data);
        setUsers(data.filter((u) => u.id !== storedUser?.id));
      } catch (err) {
        console.error("Failed to fetch users:", err);
        if (err.response?.status === 401) {
          // Token expired → logout and redirect
          logout();
          router.push("/login");
        }
      } finally {
        setLoading(false);
      }
    }

    fetchUsers();
  }, [token, user, router, setAuth, logout]);

  const handleLogout = () => {
    logout();
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white flex flex-col items-center py-10">
      {/* Header */}
      <div className="flex justify-between items-center w-3/4 max-w-4xl mb-8">
        <motion.h1
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="text-3xl font-bold"
        >
          👋 Welcome, {user?.name || "User"}
        </motion.h1>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleLogout}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-medium transition"
        >
          Logout
        </motion.button>
      </div>

      {/* User List */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-3/4 max-w-4xl bg-gray-800/60 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-gray-700"
      >
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <span>💬 Available Users</span>
        </h2>

        {loading ? (
          <p className="text-gray-400 animate-pulse">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="text-gray-400">No other users available right now.</p>
        ) : (
          <ul className="space-y-3">
            {users.map((u, i) => (
              <motion.li
                key={u.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => router.push(`/chat/${u.id}`)}
                className="flex justify-between items-center bg-gray-700/80 hover:bg-gray-600 p-3 rounded-lg cursor-pointer transition"
              >
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-sm text-gray-400">{u.email}</p>
                </div>
                <span className="text-gray-400 text-xs">Chat ➜</span>
              </motion.li>
            ))}
          </ul>
        )}
      </motion.div>
    </div>
  );
}
