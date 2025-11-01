// lib/fcmService.js
import { initializeApp } from "firebase/app";
import { getMessaging, onMessage, getToken } from "firebase/messaging";
import api from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { startLongPolling } from "./messageService";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const messaging = getMessaging(app);

export async function initFCM() {
  try {
    const fcmToken = await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    });

    // Register FCM token with backend
    const { accessToken } = useAuthStore.getState();
    await api.post(
      "/devices/register",
      { fcmToken },
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    console.log("✅ FCM Token registered");
  } catch (err) {
    console.error("Failed to init FCM:", err);
  }
}

export function listenForMessages() {
  onMessage(async (payload) => {
    console.log("📩 FCM notification received:", payload);
    await startLongPolling(); // immediately poll for pending messages
  });
}
