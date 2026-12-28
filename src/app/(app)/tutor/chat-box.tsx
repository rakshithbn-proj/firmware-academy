"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { linkSourceCitations, type ThreadSource } from "@/lib/github/source";

type Msg = { id: string; role: "user" | "assistant"; content: string };

export function ChatBox({
  threadId: initialThreadId,
  lessonSlug,
  source,
  initialMessages,
  suggestions = [],
}: {
  threadId?: number;
  lessonSlug?: string;
  /** Pinned excerpt (PW-18): sent with a new thread's first message; used to link citations. */
  source?: ThreadSource;
  initialMessages: Msg[];
  suggestions?: string[];
}) {
  const router = useRouter();
  const [threadId, setThreadId] = useState<number | undefined>(initialThreadId);
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (follow.current && messages.length > 0) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // Follow the reply only while the reader is at the bottom; scrolling up stops it.
  useEffect(() => {
    const onScroll = () => {
      follow.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 120;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(text: string) {
    const message = text.trim();
    if (!message || streaming) return;
    setError(null);
    follow.current = true;
    setInput("");
    const assistantId = `a-${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: `u-${Date.now()}`, role: "user", content: message },
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let newThreadId: number | undefined;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, lessonSlug: threadId ? undefined : lessonSlug, source: threadId ? undefined : source, message }),
        signal: controller.signal,
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok || !res.body) throw new Error(`Request failed (${res.status})`);
      const idHeader = Number(res.headers.get("X-Thread-Id"));
      if (!threadId && idHeader) {
        newThreadId = idHeader;
        setThreadId(idHeader);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => m.map((msg) => (msg.id === assistantId ? { ...msg, content: msg.content + chunk } : msg)));
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError("Couldn't reach the tutor. Check your connection and try again.");
    } finally {
      setStreaming(false);
      abortRef.current = null;
      if (newThreadId) router.replace(`/tutor/${newThreadId}`, { scroll: false });
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-16">
      {messages.length === 0 && suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Try asking:</p>
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => send(s)} className="card text-left text-sm hover:bg-surface-2">
              {s}
            </button>
          ))}
        </div>
      )}

      {/* One announcement per reply; a live region on the list would re-read it for every streamed chunk. */}
      <p role="status" className="sr-only">
        {streaming ? "The tutor is replying." : messages.length > initialMessages.length ? "Reply finished." : ""}
      </p>
      <ol className="flex flex-col gap-3">
        {messages.map((m, i) => (
          <li key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
            {m.role === "user" ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm whitespace-pre-wrap text-white dark:text-bg">
                {m.content}
              </div>
            ) : (
              <div className="card" data-testid="assistant-message">
                {m.content ? (
                  <Markdown className={`text-[15px] ${streaming && i === messages.length - 1 ? "typing" : ""}`}>
                    {source ? linkSourceCitations(m.content, source) : m.content}
                  </Markdown>
                ) : (
                  <p className="typing text-sm text-muted">Thinking</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div ref={endRef} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-bg/95 px-4 py-2 backdrop-blur lg:bottom-0 lg:left-60 lg:px-0"
      >
        <div className="mx-auto flex max-w-2xl items-end gap-2 lg:max-w-4xl lg:px-8">
          <label htmlFor="chat-input" className="sr-only">
            Message the tutor
          </label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Ask about registers, ISRs, protocols…"
            className="input max-h-36 min-h-11 resize-none py-2.5"
          />
          {streaming ? (
            <button type="button" className="btn-secondary px-3" onClick={() => abortRef.current?.abort()} aria-label="Stop">
              Stop
            </button>
          ) : (
            <button type="submit" className="btn-primary px-3" disabled={!input.trim()} aria-label="Send">
              <Icon name="send" className="size-5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
