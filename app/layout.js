"use client";
import { useEffect } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function RootLayout({ children }) {
  const { hydrated, accessToken, user, loadUserFromAPI, loadingUser } =
    useAuthStore();
  const router = useRouter();

  // ✅ Always call hooks, no condition before this
  useEffect(() => {
    if (hydrated && accessToken && !user) {
      loadUserFromAPI();
    }
  }, [hydrated, accessToken, user, loadUserFromAPI]);

  // ✅ Only decide rendering *after* all hooks have run
  if (!hydrated || loadingUser) {
    return (
      <html lang="en">
        <body className="flex min-h-screen items-center justify-center bg-gray-900 text-white">
          <p>Loading...</p>
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
