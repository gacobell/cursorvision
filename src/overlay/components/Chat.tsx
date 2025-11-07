// =============================================================
// FILE: overlay/components/Chat.tsx
// Purpose: Chat message display with user/assistant messages
// =============================================================

import React, { useEffect, useRef } from "react";

export type Message = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
};

export function Chat({ messages }: { messages: Message[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto space-y-3 p-4"
      style={{ maxHeight: "400px" }}
    >
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
        >
          <div
            className={`max-w-[80%] rounded-2xl px-4 py-2 ${
              msg.role === "user"
                ? "bg-white text-black"
                : msg.role === "system"
                ? "bg-blue-500/20 text-blue-200 border border-blue-500/30"
                : "bg-white/10 text-white border border-white/10"
            }`}
          >
            <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
            <div className="text-xs opacity-50 mt-1">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

