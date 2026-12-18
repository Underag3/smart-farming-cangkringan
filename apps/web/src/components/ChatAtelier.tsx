"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { api } from "@/lib/api";
import type { ChatResponse } from "@/lib/types";

interface Bubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: ChatResponse["citations"];
  mode?: ChatResponse["mode"];
  modelUsed?: string | null;
  rated?: 1 | -1;
  animate?: boolean;
}

function AiFarmerAvatar({ thinking = false }: { thinking?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#222222]/25 bg-white text-[#181818] shadow-sm transition-transform duration-300 ${
        thinking ? "animate-pulse ring-2 ring-[#222222]/15" : ""
      }`}
    >
      <svg
        viewBox="0 0 32 32"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Caping (topi petani kerucut) dengan garis sirkuit */}
        <path d="M4 13.5L16 5.5L28 13.5H4Z" fill="#181818" fillOpacity="0.08" />
        <path d="M4 13.5L16 5.5L28 13.5" />
        <path d="M3 13.5H29" />
        <path d="M16 5.5V9.5" />
        <circle cx="16" cy="4.2" r="1" fill="currentColor" stroke="none" />
        {/* Wajah / Visor AI */}
        <path d="M10.5 13.5V17.5C10.5 20.5 13 22.8 16 22.8C19 22.8 21.5 20.5 21.5 17.5V13.5" />
        <rect x="11.8" y="15.4" width="8.4" height="3.2" rx="1.6" fill="#181818" />
        <circle cx="14.1" cy="17" r="0.85" fill="#FFFFFF" stroke="none" />
        <circle cx="17.9" cy="17" r="0.85" fill="#FFFFFF" stroke="none" />
        {/* Bahu + node AI */}
        <path d="M8.5 27.5C9.5 24.8 12.4 23.6 16 23.6C19.6 23.6 22.5 24.8 23.5 27.5" />
        <path d="M25.5 7.5L27 6M27.5 10H29" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

function normalizeNotations(raw: string): string {
  return raw
    .replace(/\$R\^2\$/g, "R²")
    .replace(/\$m\^2\$/g, "m²")
    .replace(/\$([^$\n]*[\^_\\][^$\n]*)\$/g, (_, expr: string) =>
      expr.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/\\times/g, "×")
    );
}

function renderInlineMarkdown(line: string, isUser: boolean): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={idx}
          className={isUser ? "font-semibold" : "font-semibold text-[#112617]"}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className={
            isUser
              ? "rounded bg-white/15 px-1 py-0.5 text-[13px]"
              : "rounded bg-[#303030]/10 px-1 py-0.5 text-[13px]"
          }
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderChatContent(raw: string, isUser: boolean): React.ReactNode {
  const text = normalizeNotations(raw);
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="list-disc space-y-1 pl-5">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item, isUser)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }
    flushList(`list-${idx}`);
    if (!trimmed) return;
    const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${idx}`} className="font-semibold">
          {renderInlineMarkdown(headingMatch[1], isUser)}
        </p>
      );
      return;
    }
    blocks.push(
      <p key={`p-${idx}`}>{renderInlineMarkdown(trimmed, isUser)}</p>
    );
  });
  flushList("list-end");

  return <div className="space-y-2">{blocks}</div>;
}

const THINKING_STEPS = [
  "Memproses pertanyaan",
  "Menelusuri data Cangkringan",
  "Menyusun jawaban",
];

function ThinkingIndicator() {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % THINKING_STEPS.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="chat-msg-enter flex items-start gap-2.5 justify-start">
      <AiFarmerAvatar thinking />
      <div className="flex items-center gap-2.5 rounded-[4px] border border-[rgba(48,48,48,0.16)] bg-[#F7F7F5] px-4 py-3 text-sm">
        <span key={stepIdx} className="thinking-shimmer font-medium chat-msg-enter">
          {THINKING_STEPS[stepIdx]}
        </span>
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="chat-typing-dot h-1.5 w-1.5 rounded-full bg-[#303030]" />
          <span className="chat-typing-dot chat-typing-dot-2 h-1.5 w-1.5 rounded-full bg-[#303030]" />
          <span className="chat-typing-dot chat-typing-dot-3 h-1.5 w-1.5 rounded-full bg-[#303030]" />
        </span>
      </div>
    </div>
  );
}

function TypewriterReply({
  content,
  animate,
  onTick,
  onComplete,
}: {
  content: string;
  animate: boolean;
  onTick: () => void;
  onComplete: () => void;
}) {
  const [visibleLen, setVisibleLen] = useState(() => (animate ? 0 : content.length));

  useEffect(() => {
    if (!animate) {
      setVisibleLen(content.length);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setVisibleLen(content.length);
      return;
    }

    setVisibleLen(0);
    const step = Math.max(2, Math.ceil(content.length / 75));
    const timer = window.setInterval(() => {
      setVisibleLen((prev) => {
        const next = Math.min(content.length, prev + step);
        if (next >= content.length) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 16);

    return () => window.clearInterval(timer);
  }, [content, animate]);

  const isTyping = visibleLen < content.length;

  useEffect(() => {
    if (!animate) return;
    if (isTyping) {
      onTick();
    } else {
      onComplete();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleLen, isTyping, animate]);
  const shown = content.slice(0, visibleLen);

  return (
    <div>
      {renderChatContent(shown, false)}
      {isTyping && <span className="chat-cursor" aria-hidden="true" />}
    </div>
  );
}

const SAMPLE_QUESTIONS = [
  "Berapa biaya tanam padi per hektar dan rinciannya?",
  "Kalau lahan saya cuma 0,4 hektar, berapa modal tanam salak pondoh?",
  "Hama apa yang paling sering muncul di Cangkringan?",
  "Lahan saya elevasi 800 m, pH 5,8, NDVI 0,75, masuk segmen apa?",
  "Kalurahan mana yang paling banyak tadah hujan dan mana yang NDVI terendah?",
];

export function ChatAtelier() {
  const params = useSearchParams();
  const initialQuery = params.get("q");
  const triggeredInitial = useRef<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<Bubble[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Silakan ajukan pertanyaan mengenai estimasi biaya tanam berdasarkan luas lahan, catatan hama, profil 5 kalurahan di Cangkringan, atau kesesuaian kondisi tanah.",
      citations: [
        { source: "Basis Pengetahuan Cangkringan", detail: "6 dokumen referensi" },
      ],
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({
    welcome: true,
  });

  function scrollToBottom() {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userBubble: Bubble = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextHistory = [...messages, userBubble]
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userBubble]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chat({
        question: trimmed,
        history: nextHistory.slice(0, -1),
      });
      const assistantBubble: Bubble = {
        id: res.message_id,
        role: "assistant",
        content: res.answer,
        citations: res.citations,
        mode: res.mode,
        modelUsed: res.model_used,
        animate: true,
      };
      setMessages((prev) => [...prev, assistantBubble]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menghubungi API backend. Pastikan server FastAPI berjalan."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQuery && triggeredInitial.current !== initialQuery) {
      triggeredInitial.current = initialQuery;
      submitQuestion(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, loading]);

  async function handleRate(msgId: string, rating: 1 | -1) {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, rated: rating } : m))
    );
    try {
      await api.sendFeedback({ message_id: msgId, rating });
    } catch {
      // keep optimistic UI
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Chat Surface */}
      <div className="lg:col-span-8">
        <div className="rounded-[6px] border border-[rgba(48,48,48,0.2)] bg-white shadow-[0_4px_20px_rgba(17,38,23,0.08)]">
          <div className="flex items-center justify-between border-b border-[rgba(48,48,48,0.16)] px-5 py-3 text-xs text-[#5C584F]">
            <span className="uppercase tracking-[0.12em]">
              Konsultasi Pertanian
            </span>
            <span>Berbasis data lokal &amp; acuan BPS</span>
          </div>

          <div
            ref={scrollContainerRef}
            className="max-h-[460px] space-y-4 overflow-y-auto scroll-smooth p-5"
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const shouldAnimate = msg.id !== "welcome";
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    isUser ? "justify-end" : "justify-start"
                  } ${shouldAnimate ? "chat-msg-enter" : ""}`}
                >
                  {!isUser && <AiFarmerAvatar />}
                  <div
                    className={`max-w-[86%] rounded-[4px] px-4 py-3.5 text-[15px] leading-relaxed md:max-w-[80%] ${
                      isUser
                        ? "bg-[#20462B] text-[#FFFFFF]"
                        : "border border-[rgba(48,48,48,0.16)] bg-[#F7F7F5] text-[#303030]"
                    }`}
                  >
                    {isUser ? (
                      renderChatContent(msg.content, true)
                    ) : (
                      <TypewriterReply
                        content={msg.content}
                        animate={Boolean(msg.animate)}
                        onTick={scrollToBottom}
                        onComplete={() =>
                          setCompletedIds((prev) =>
                            prev[msg.id] ? prev : { ...prev, [msg.id]: true }
                          )
                        }
                      />
                    )}

                    {!isUser &&
                      (completedIds[msg.id] || !msg.animate) &&
                      msg.citations &&
                      msg.citations.length > 0 && (
                      <div className="chat-msg-enter mt-3 flex flex-wrap items-center gap-1.5 border-t border-[rgba(48,48,48,0.14)] pt-2.5 text-[11px] text-[#5C584F]">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#20462B]" />
                        <span>Sumber:</span>
                        {msg.citations.map((cit, idx) => (
                          <span
                            key={`${cit.source}-${idx}`}
                            className="rounded-[3px] border border-[rgba(48,48,48,0.18)] bg-white px-2 py-0.5 font-medium text-[#303030]"
                          >
                            {cit.source}
                          </span>
                        ))}
                        {msg.mode === "llm" && msg.modelUsed && (
                          <span className="rounded-[3px] border border-[#20462B]/35 bg-[#20462B]/10 px-2 py-0.5 font-medium text-[#20462B]">
                            Model: {msg.modelUsed}
                          </span>
                        )}
                        {msg.mode === "fallback" && (
                          <span className="rounded-[3px] border border-dashed border-[#8D6E63] px-2 py-0.5 font-medium text-[#8D6E63]">
                            Jawaban Otomatis Data
                          </span>
                        )}
                      </div>
                    )}

                    {!isUser &&
                      (completedIds[msg.id] || !msg.animate) &&
                      msg.id !== "welcome" && (
                      <div className="chat-msg-enter mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRate(msg.id, 1)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs transition-colors ${
                            msg.rated === 1
                              ? "border-[#20462B] bg-[#20462B] text-[#FFFFFF]"
                              : "border-[rgba(48,48,48,0.2)] bg-white text-[#5C584F] hover:text-[#303030]"
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>Membantu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate(msg.id, -1)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs transition-colors ${
                            msg.rated === -1
                              ? "border-red-700 bg-red-800 text-white"
                              : "border-[rgba(48,48,48,0.2)] bg-white text-[#5C584F] hover:text-[#303030]"
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                          <span>Kurang Tepat</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && <ThinkingIndicator />}
          </div>

          {error && (
            <div className="mx-5 mb-3 rounded-[4px] border border-red-400 bg-red-50 p-3 text-sm text-red-900">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(input);
            }}
            className="flex flex-col gap-2 border-t border-[rgba(48,48,48,0.16)] p-4 sm:flex-row"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan, mis. biaya tanam salak 0,4 ha..."
              className="min-h-[48px] flex-1 rounded-[4px] border border-[rgba(48,48,48,0.25)] bg-white px-4 text-base text-[#303030] placeholder:text-[#5C584F] focus:border-[#20462B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length < 2}
              className="btn-drs-primary px-6"
            >
              <Send className="h-4 w-4" />
              <span>Kirim</span>
            </button>
          </form>
        </div>
      </div>

      {/* Right: Prompt Chips in Dashed Architectural List */}
      <div className="flex flex-col justify-between lg:col-span-4">
        <div>
          <p className="eyebrow-tag">
            <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
            <span>Contoh Pertanyaan</span>
          </p>
          <p className="mt-2 text-sm text-[#5C584F]">
            Pilih salah satu contoh pertanyaan berikut:
          </p>
          <div className="mt-4 space-y-2.5">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => submitQuestion(q)}
                disabled={loading}
                className="group flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[4px] border border-dashed border-[rgba(48,48,48,0.4)] bg-white px-3.5 py-2.5 text-left text-sm text-[#303030] shadow-sm transition-all hover:border-[#20462B] hover:bg-[#F7F7F5]"
              >
                <span>{q}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#5C584F] transition-transform group-hover:translate-x-1 group-hover:text-[#20462B]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
