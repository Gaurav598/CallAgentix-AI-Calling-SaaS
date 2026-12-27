"use client";

import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AudioLines, RotateCcw, Send } from "lucide-react";
import { speakLine, speechSupported, stopSpeech } from "@/lib/demo-audio";
import { ui, type WorkspaceData } from "./types";

type Turn = {
  role: "agent" | "user";
  text: string;
  matchedFaq?: string;
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function replyFromKnowledge(
  message: string,
  kind: "support" | "sales",
  data: WorkspaceData,
): { text: string; matchedFaq?: string } {
  const lower = message.toLowerCase();
  if (/(stop|unsubscribe|do not call|don't call|opt out|opt-out)/.test(lower)) {
    return {
      text: "Understood — I apologize for the interruption and will end this call right away. (In live mode, a reviewer marks this call opt_out to suppress future dialing.)",
    };
  }
  if (/(book|appointment|schedule|confirm|reserve)/.test(lower)) {
    return {
      text: `I'm an AI assistant for ${data.company.name}, so I won't claim an appointment is booked automatically. I can note your preferred time for a human teammate to confirm.`,
    };
  }

  const queryTokens = new Set(tokenize(message));
  let bestScore = 0;
  let bestFaq: { question: string; answer: string } | null = null;

  for (const faq of data.faqs) {
    const qTokens = tokenize(`${faq.question} ${faq.category || ""}`);
    let score = 0;
    for (const token of qTokens) {
      if (queryTokens.has(token)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestFaq = faq;
    }
  }

  if (bestFaq && bestScore > 0) {
    return { text: bestFaq.answer, matchedFaq: bestFaq.question };
  }

  return {
    text:
      kind === "support"
        ? `I don't see an exact answer for that in ${data.company.name}'s FAQs yet. A human team member will follow up.`
        : `Thanks for asking! I don't have that detail verified in our saved FAQs, so I'd be glad to flag this for a human advisor at ${data.company.name}.`,
  };
}

export function SandboxTab({ data }: { data: WorkspaceData }) {
  const [kind, setKind] = useState<"support" | "sales">("support");
  const [voiceOn, setVoiceOn] = useState(false);
  const hasSpeech = useSyncExternalStore(
    () => () => {},
    () => speechSupported(),
    () => false,
  );
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([
    { role: "agent", text: data.settings.support_greeting },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  const reset = (nextKind: "support" | "sales") => {
    stopSpeech();
    setKind(nextKind);
    setTurns([
      {
        role: "agent",
        text:
          nextKind === "support"
            ? data.settings.support_greeting
            : data.settings.sales_greeting,
      },
    ]);
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput("");
    const reply = replyFromKnowledge(text, kind, data);
    setTurns((prev) => [
      ...prev,
      { role: "user", text },
      { role: "agent", text: reply.text, matchedFaq: reply.matchedFaq },
    ]);
    if (voiceOn) {
      void speakLine(reply.text, "agent", "en-IN");
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      <div className={`${ui.card} lg:col-span-8 flex flex-col min-h-[480px]`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              Interactive agent sandbox
            </h2>
            <p className="text-xs text-slate-500">
              Local keyword match against your saved greetings, FAQs, and safety
              rules. Nothing is saved to PostgreSQL call history.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(["support", "sales"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => reset(mode)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  kind === mode
                    ? "bg-slate-950 text-white"
                    : "border border-slate-200 bg-white text-slate-700"
                }`}
              >
                {mode}
              </button>
            ))}
            <button
              type="button"
              onClick={() => reset(kind)}
              className={ui.buttonSecondary}
              aria-label="Reset sandbox conversation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto max-h-[340px] pr-1 mb-4">
          {turns.map((turn, idx) => (
            <div
              key={`${idx}-${turn.role}`}
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                turn.role === "user"
                  ? "ml-auto bg-slate-950 text-white"
                  : "mr-auto bg-slate-100 text-slate-900"
              }`}
            >
              <p>{turn.text}</p>
              {turn.matchedFaq && (
                <p className="mt-1.5 text-[10px] font-mono text-emerald-700">
                  Matched FAQ: {turn.matchedFaq}
                </p>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSend} className="flex gap-2">
          <input
            className={ui.field}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question from your FAQs, or type 'stop calling me'..."
          />
          <button className={ui.button} type="submit">
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>

      <div className={`${ui.card} lg:col-span-4 space-y-4`}>
        <h3 className="text-sm font-semibold text-slate-950">
          Sandbox details
        </h3>
        <div className="space-y-2 text-xs text-slate-600">
          <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
            <span>Loaded FAQs</span>
            <strong className="text-slate-950">{data.faqs.length}</strong>
          </div>
          <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
            <span>Configured voice</span>
            <strong className="text-slate-950">{data.settings.voice_id}</strong>
          </div>
          <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
            <span>Configured model</span>
            <strong className="text-slate-950">
              {data.settings.model_name}
            </strong>
          </div>
        </div>

        {hasSpeech && (
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
              voiceOn
                ? "border-sky-300 bg-sky-50 text-sky-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <AudioLines className="w-4 h-4" />
            Read replies aloud: {voiceOn ? "ON" : "OFF"}
          </button>
        )}

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Quick test prompts
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[
              "Can you book me an appointment?",
              "Please stop calling me",
              ...(data.faqs[0] ? [data.faqs[0].question] : []),
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setInput(sample)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 hover:border-slate-400 text-left"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
