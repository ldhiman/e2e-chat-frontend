// lib/db.js
import Dexie from "dexie";

export const db = new Dexie("chatApp");

db.version(1).stores({
  messages: "++id, senderId, receiverId, deviceId, timestamp",
});

export async function saveMessage(msg) {
  await db.messages.put({
    id: msg.id,
    senderId: msg.sender_id || msg.senderId,
    receiverId: msg.receiver_id || msg.receiverId,
    content: msg.content,
    createdAt: msg.created_at || msg.createdAt || new Date().toISOString(),
  });
}

export async function getMessagesBetween(userId, receiverId) {
  return await db.messages
    .where("[senderId+receiverId]")
    .anyOf([
      [userId, receiverId],
      [receiverId, userId],
    ])
    .sortBy("timestamp");
}
