import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { Bot, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import {
  clearStoredConversation,
  getPztChat,
  loadStoredConversation,
  messageText,
  persistUserMessage,
  setAiAppContext,
} from "@/lib/ai-chat";
import { useAiAppContext } from "@/lib/ai/app-context";
import { hasSession } from "@/lib/session";
import { cn } from "@/lib/utils";

/**
 * PZT AI chat window. Every window in the app shares one ongoing conversation
 * stored on the account, and every answer is grounded in the user's own
 * Positions and Discover context — never in invented market figures.
 */
export function PztAiChat({
  lessonContext,
  lessonId,
  placeholder = "Ask about a pool, a position, impermanent loss, risk sizing…",
  suggestions = [],
  className,
  height = "h-[26rem]",
}: {
  /** Reading material the answer should stay close to, when a lesson is open. */
  lessonContext?: string | undefined;
  lessonId?: string | undefined;
  placeholder?: string;
  suggestions?: string[];
  className?: string | undefined;
  height?: string;
}) {
  const chat = getPztChat();
  const { messages, sendMessage, status, error, setMessages } = useChat({ chat });
  const appContext = useAiAppContext();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    setAiAppContext(appContext);
  }, [appContext]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const ok = await hasSession();
      if (cancelled) return;
      setSignedIn(ok);
      if (ok) await loadStoredConversation();
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!busy) textareaRef.current?.focus();
  }, [busy]);

  const send = (value: string) => {
    const content = value.trim();
    if (!content || busy) return;
    setText("");
    void persistUserMessage(content, lessonId);
    void sendMessage(
      { text: content },
      { body: lessonContext ? { lessonContext } : {} },
    );
  };

  if (signedIn === false) {
    return (
      <div className={cn("rounded-lg border border-border bg-elevated p-4", className)}>
        <p className="text-support text-muted-foreground">
          Sign in to ask PZT AI about your positions, pools and lessons. Your conversation is kept on
          your account.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className={cn("min-h-0 overflow-hidden rounded-lg border border-border", height)}>
        <Conversation className="h-full">
          <ConversationContent className="gap-4">
            {messages.length === 0 ? (
              <ConversationEmptyState
                icon={<Bot aria-hidden className="size-5 text-gold" />}
                title="Ask PZT AI"
                description="Answers cover DeFi, crypto and trading mechanics using your own positions and Discover selection. Nothing here is financial advice and no outcome is guaranteed."
              />
            ) : (
              messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  <MessageContent>
                    <MessageResponse>{messageText(message)}</MessageResponse>
                  </MessageContent>
                </Message>
              ))
            )}
            {status === "submitted" ? <Shimmer>Thinking…</Shimmer> : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      </div>

      {error ? (
        <p role="alert" className="text-support text-destructive">
          {error.message || "PZT AI could not answer that request. Try again in a moment."}
        </p>
      ) : null}

      {suggestions.length > 0 && messages.length === 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <Button key={s} type="button" size="sm" variant="outline" onClick={() => send(s)}>
              {s}
            </Button>
          ))}
        </div>
      ) : null}

      <PromptInput
        onSubmit={(_message, event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <PromptInputTextarea
          ref={textareaRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={placeholder}
          autoFocus
        />
        <PromptInputFooter className="justify-between">
          {messages.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                void clearStoredConversation()
                  .then(() => {
                    setMessages([]);
                    toast.success("Conversation cleared");
                  })
                  .catch(() => toast.error("The conversation could not be cleared"));
              }}
            >
              <Trash2 aria-hidden className="size-4" /> New conversation
            </Button>
          ) : (
            <span className="text-support text-muted-foreground">Not financial advice</span>
          )}
          <PromptInputSubmit status={status} disabled={!text.trim() && !busy} />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
