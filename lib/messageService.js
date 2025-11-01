// lib/messageService.js
import api from "@/lib/axios";
import { decryptMessage } from "@/lib/crypto";
import { saveMessage } from "@/lib/db";
import { useAuthStore } from "@/store/authStore";

let stopPolling = false;

export function stopLongPolling() {
  stopPolling = true;
}

export async function startLongPolling() {
  const { accessToken } = useAuthStore.getState();
  const privateKey = localStorage.getItem("privateKey");

  stopPolling = false;

  async function poll() {
    if (stopPolling) return;
    let deviceId = localStorage.getItem("deviceId");
    if (!deviceId) {
      deviceId = uuidv4();
      localStorage.setItem("deviceId", deviceId);
    }
    try {
      const { data } = await api.get("/messages/pending/" + deviceId, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 30000, // 30s
      });

      console.log("Polled messages:", data);

      const ackIds = [];

      for (const msg of data || []) {
        let encrypted;
        try {
          encrypted = JSON.parse(msg.ciphertext);
        } catch {
          console.warn("Invalid ciphertext:", msg.ciphertext);
          return;
        }

        const decrypted = await decryptMessage(privateKey, encrypted);
        console.log("Decrypted message:", decrypted);
        let msg_ = {
          ...msg,
          status: "received",
          content: decrypted,
          timestamp: Date.now(),
        };
        console.log("Saving message:", msg_);
        await saveMessage(msg_);

        // Acknowledge receipt
        ackIds.push(msg.id);
      }

      if (ackIds.length > 0) {
        await api.post(
          "/messages/ack",
          { messageIds: ackIds },
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        console.log("ACKed messages:", ackIds.length);
      }

      // restart loop
      poll();
    } catch (err) {
      console.warn("Polling error:", err.message);
      setTimeout(poll, 2000); // retry
    }
  }

  poll();
}
