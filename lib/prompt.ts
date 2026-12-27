export type AgentPromptInput = {
  company: string;
  instructions: string;
  faqs: { question: string; answer: string; category?: string }[];
  kind: "support" | "sales";
  language?: string;
};

export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  "en-hi": "English & Hindi (code-switching allowed)",
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  mr: "Marathi",
  bn: "Bengali",
};

export const VOICE_OPTIONS = [
  { id: "Elliot", label: "Elliot (Balanced, warm)" },
  { id: "Rohan", label: "Rohan (Indian English, crisp)" },
  { id: "Savannah", label: "Savannah (Friendly, support)" },
  { id: "Spencer", label: "Spencer (Direct, sales)" },
  { id: "Neha", label: "Neha (Clear, conversational)" },
  { id: "Cole", label: "Cole (Calm, measured)" },
] as const;

export const MODEL_OPTIONS = [
  { id: "gpt-4o-mini", label: "GPT-4o mini (Fast, low cost)" },
  { id: "gpt-4o", label: "GPT-4o (High reasoning)" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini (Balanced)" },
] as const;

export const FAQ_CATEGORIES = [
  "general",
  "pricing",
  "hours",
  "policy",
  "product",
  "support",
] as const;

export const OUTCOME_OPTIONS = [
  "interested",
  "not_interested",
  "callback_requested",
  "handoff_requested",
  "opt_out",
  "resolved",
  "unresolved",
] as const;

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
] as const;

export function buildAssistantSystemPrompt(input: AgentPromptInput): string {
  const faq = input.faqs.length
    ? input.faqs
        .map(
          (x) =>
            `${x.category ? `[${x.category.toUpperCase()}] ` : ""}Q: ${x.question}\nA: ${x.answer}`,
        )
        .join("\n\n")
    : "No FAQs configured yet.";

  const purpose =
    input.kind === "support"
      ? "Resolve customer support questions. If unsure, say a human will follow up."
      : "Speak only to a person who agreed to receive this call. Ask permission to continue, respect refusal, and never invent an appointment.";

  const languageLabel =
    LANGUAGE_LABELS[input.language || "en"] || LANGUAGE_LABELS.en;

  const instructions = input.instructions.trim() || "Be concise, polite, and helpful.";

  return [
    `You are the AI voice agent for ${input.company}. ${purpose}`,
    `Preferred language: ${languageLabel}.`,
    `Company instructions:\n${instructions}`,
    `FAQs:\n${faq}`,
    "Say you are an AI assistant. If the caller asks to stop, acknowledge and end. Do not claim an appointment, callback, lead or handoff was created unless a human confirms it.",
  ].join("\n\n");
}
