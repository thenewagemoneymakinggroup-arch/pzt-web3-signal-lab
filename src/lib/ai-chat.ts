import { DefaultChatTransport, type UIMessage } from "ai";
import { Chat } from "@ai-sdk/react";
import { supabase } from "@/integrations/supabase/client";
import { appendChatMessage, clearChatMessages, listChatMessages } from "@/lib/ai-chat.functions";
import { hasSession } from "@/lib/session";

/** Plain text of a UI message, used for display fallbacks and persistence. */
export function messageText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}

/**
 * One ongoing PZT AI conversation per account. A single shared `Chat` instance
 * backs every chat window in the app (PZT AI, the Academy mentor and the lesson
 * windows), so they all show the same conversation, and every message is written
 * to the account so it survives reloads and follows the user between devices.
 */
let latestContext = "";

/** Publishes the Positions/Discover context the next question should be answered with. */
export function setAiAppContext(context: string) {
  latestContext = context;
}

async function bearerHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

let sharedChat: Chat<UIMessage> | null = null;

export function getPztChat(): Chat<UIMessage> {
  if (sharedChat) return sharedChat;
  sharedChat = new Chat<UIMessage>({
    id: "pzt-ai",
    transport: new DefaultChatTransport<UIMessage>({
      api: "/api/chat",
      prepareSendMessagesRequest: async ({ messages, body }) => ({
        body: {
          messages,
          appContext: latestContext,
          lessonContext: (body as Record<string, unknown> | undefined)?.["lessonContext"] ?? null,
        },
        headers: await bearerHeaders(),
      }),
    }),
    onFinish: ({ message }: { message: UIMessage }) => {
      const content = messageText(message);
      if (!content) return;
      void appendChatMessage({ data: { role: "assistant", content } }).catch(() => undefined);
    },
  });
  return sharedChat;
}

let historyLoaded = false;

/** Loads the stored conversation into the shared chat once per page load. */
export async function loadStoredConversation() {
  if (historyLoaded) return;
  historyLoaded = true;
  if (!(await hasSession())) return;
  try {
    const rows = await listChatMessages();
    if (rows.length === 0) return;
    const chat = getPztChat();
    if (chat.messages.length > 0) return;
    chat.messages = rows.map((row) => ({
      id: row.id,
      role: row.role,
      parts: [{ type: "text", text: row.content }],
    })) as UIMessage[];
  } catch {
    historyLoaded = false;
  }
}

export async function persistUserMessage(content: string, lessonId?: string | undefined) {
  if (!content.trim()) return;
  await appendChatMessage({
    data: { role: "user", content, lessonId: lessonId ?? null },
  }).catch(() => undefined);
}

export async function clearStoredConversation() {
  await clearChatMessages();
  getPztChat().messages = [];
}
