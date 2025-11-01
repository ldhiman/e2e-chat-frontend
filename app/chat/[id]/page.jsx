"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/axios";
import { useAuthStore } from "@/store/authStore";
import { encryptMessage } from "@/lib/crypto";
import { useLiveQuery } from "dexie-react-hooks";
import { db, saveMessage } from "@/lib/db";
import { startLongPolling, stopLongPolling } from "@/lib/messageService";

export default function ChatPage() {
  const { id: receiverId } = useParams();
  const router = useRouter();
  const { user, accessToken } = useAuthStore();
  const [input, setInput] = useState("");
  const [receiver, setReceiver] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const bottomRef = useRef(null);

  // 👇 Live subscription: re-renders when Dexie data changes
  const messages = useLiveQuery(
    async () => {
      if (!user || !receiverId) return [];
      return await db.messages
        .filter(
          (m) =>
            (String(m.senderId) === String(user.id) &&
              String(m.receiverId) === String(receiverId)) ||
            (String(m.senderId) === String(receiverId) &&
              String(m.receiverId) === String(user.id))
        )
        .sortBy("createdAt");
    },
    [user?.id, receiverId],
    []
  );

  useEffect(() => {
    startLongPolling();
    return () => stopLongPolling();
  }, []);

  // useEffect(async () => {
  //   await db.messages
  //     .toArray()
  //     .then((msgs) => {
  //       console.log("All messages in DB:", msgs);
  //     })
  //     .catch((err) => {
  //       console.error("Error fetching messages from DB:", err);
  //     });
  // }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!receiverId || !accessToken || !user) return;

    const fetchUser = async () => {
      try {
        setLoading(true);
        const [{ data: userData }] = await Promise.all([
          api.get(`/users/profile/${receiverId}`),
        ]);
        setReceiver(userData.user);
        console.log("Loaded receiver:", userData.user);
      } catch (err) {
        console.error("Chat load failed:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [receiverId, accessToken]);

  const sendMessage = async (e) => {
    e.preventDefault();

    if (!user || !user.id) {
      console.warn("User not loaded yet");
      return;
    }

    if (!input.trim() || sending) return;

    const newMessage = {
      senderId: user.id,
      receiverId,
      msgType: "text",
    };

    // setMessages((prev) => [...prev, newMessage]);
    saveMessage({
      ...newMessage,
      content: input.trim(),
      status: "sending",
      createdAt: new Date().toISOString(),
    });
    setInput("");
    setSending(true);

    try {
      const res = await api.get(`/devices/public-keys/${receiverId}`);
      const user_devices = res.data.devices;

      for (const device of user_devices) {
        // Encrypt message for each device (pseudo-code)
        const encryptedContent = await encryptMessage(
          device.publicKey,
          input.trim()
        );

        newMessage.content = JSON.stringify(encryptedContent);
        newMessage.deviceId = device.deviceId;
        await api.post("/messages/send", newMessage);
      }

      // await api.post("/messages/send", newMessage);
    } catch (err) {
      console.error("Send failed:", err);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen justify-center items-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent mb-4"></div>
          <p className="text-white text-lg">Loading chat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <div className="bg-white/10 backdrop-blur-xl border-b border-white/10 shadow-lg sticky top-0 z-10">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            {/* Back Button */}
            <button
              onClick={() => router.push("/")}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Go back"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            {/* User Info */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-lg">
                    {receiver?.name?.charAt(0).toUpperCase() || "U"}
                  </span>
                </div>
                {/* Online Indicator */}
                <div
                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-gray-900 ${
                    isOnline ? "bg-green-500" : "bg-gray-500"
                  }`}
                ></div>
              </div>
              <div>
                <h1 className="text-white font-semibold text-lg">
                  {receiver?.name || "User"}
                </h1>
                <p className="text-gray-400 text-xs flex items-center gap-1">
                  <svg
                    className="w-3 h-3 text-green-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  End-to-end encrypted
                </p>
              </div>
            </div>
          </div>

          {/* Options Menu */}
          <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="bg-white/5 p-8 rounded-full mb-4">
              <svg
                className="w-16 h-16 text-gray-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
            </div>
            <p className="text-gray-400 text-lg mb-2">No messages yet</p>
            <p className="text-gray-500 text-sm">
              Send a message to start the conversation
            </p>
          </div>
        )}

        {messages.map((msg, i) => {
          const isSent = msg.senderId === user.id;
          const showAvatar =
            i === 0 || messages[i - 1]?.senderId !== msg.senderId;

          return (
            <div
              key={i}
              className={`flex items-end gap-2 ${
                isSent ? "justify-end" : "justify-start"
              }`}
            >
              {/* Avatar for received messages */}
              {!isSent && (
                <div
                  className={`w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0 ${
                    showAvatar ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <span className="text-white text-xs font-semibold">
                    {receiver?.name?.charAt(0).toUpperCase() || "U"}
                  </span>
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`relative max-w-[70%] md:max-w-md ${
                  isSent
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-2xl rounded-br-md"
                    : "bg-white/10 backdrop-blur-sm text-white rounded-2xl rounded-bl-md border border-white/10"
                }`}
              >
                <div className="px-4 py-2.5">
                  <p className="break-words text-sm leading-relaxed">
                    {msg.content}
                  </p>
                  <div
                    className={`flex items-center gap-1 mt-1 text-[10px] ${
                      isSent ? "text-white/70" : "text-gray-400"
                    }`}
                  >
                    <span>
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {isSent && (
                      <svg
                        className="w-3.5 h-3.5 ml-1"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </div>

              {/* Spacing for sent messages */}
              {isSent && <div className="w-8"></div>}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="bg-white/10 backdrop-blur-xl border-t border-white/10 p-4">
        <div className="flex items-end gap-3 max-w-4xl mx-auto">
          {/* Attachment Button */}
          <button
            type="button"
            className="p-3 hover:bg-white/10 rounded-full transition-colors flex-shrink-0"
            aria-label="Attach file"
          >
            <svg
              className="w-6 h-6 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
          </button>

          {/* Message Input */}
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) =>
                e.key === "Enter" && !e.shiftKey && sendMessage(e)
              }
              placeholder="Type a message..."
              className="w-full px-5 py-3 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all pr-12"
            />
            {/* Emoji Button */}
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full transition-colors"
              aria-label="Add emoji"
            >
              <svg
                className="w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </button>
          </div>

          {/* Send Button */}
          <button
            onClick={sendMessage}
            disabled={!input.trim() || sending}
            className="p-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed rounded-full transition-all hover:scale-105 active:scale-95 flex-shrink-0 shadow-lg"
            aria-label="Send message"
          >
            {sending ? (
              <svg
                className="w-6 h-6 text-white animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
            ) : (
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            )}
          </button>
        </div>

        {/* Encryption Notice */}
        <div className="flex items-center justify-center gap-1 mt-2 text-xs text-gray-500">
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
              clipRule="evenodd"
            />
          </svg>
          <span>Messages are end-to-end encrypted</span>
        </div>
      </div>
    </div>
  );
}
