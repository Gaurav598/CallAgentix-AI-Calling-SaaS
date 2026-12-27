export type WorkspaceUser = {
  id: string;
  org_id: string;
  name: string;
  email: string;
};

export type CompanyRecord = {
  id: string;
  name: string;
  timezone: string;
};

export type SettingsRecord = {
  instructions: string;
  support_greeting: string;
  sales_greeting: string;
  allowed_start: number;
  allowed_end: number;
  recording_enabled: boolean;
  voice_id: string;
  model_name: string;
  language: string;
  max_duration_seconds: number;
  knowledge_dirty: boolean;
  support_assistant_id: string | null;
  sales_assistant_id: string | null;
  updated_at?: string;
};

export type FaqRecord = {
  id: string;
  question: string;
  answer: string;
  category: string;
  created_at: string;
  updated_at?: string;
};

export type PhoneNumberRecord = {
  id: string;
  number: string;
  provider_id: string;
  label: string;
  inbound_enabled: boolean;
  outbound_enabled: boolean;
  campaign_count: number;
};

export type ContactRecord = {
  id: string;
  name: string;
  phone: string;
  consent_at: string | null;
  consent_source: string | null;
  opted_out_at: string | null;
  created_at: string;
};

export type CampaignRecord = {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  number_id: string;
  number_phone: string | null;
  number_label: string | null;
  contacts: number;
  pending_count: number;
  dispatched_count: number;
  failed_count: number;
  skipped_count: number;
  contact_ids: string[];
};

export type CallRecord = {
  id: string;
  provider_call_id: string | null;
  direction: "inbound" | "outbound";
  customer_number: string | null;
  status: string;
  ended_reason: string | null;
  transcript: string | null;
  summary: string | null;
  outcome: string | null;
  notes: string | null;
  cost: string | number | null;
  recording_key: string | null;
  recording_error: string | null;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  campaign_name: string | null;
  contact_name: string | null;
};

export type LeadRecord = {
  id: string;
  call_id: string;
  name: string | null;
  phone: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  call_outcome: string | null;
};

export type CallbackRecord = {
  id: string;
  call_id: string;
  due_at: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  phone: string | null;
};

export type HandoffRecord = {
  id: string;
  call_id: string;
  reason: string | null;
  status: string;
  created_at: string;
  phone: string | null;
};

export type AnalyticsRecord = {
  total: number;
  ended: number;
  failed: number;
  inbound: number;
  outbound: number;
  needs_review: number;
  cost: string | number;
  minutes: string | number;
  open_leads: number;
  open_callbacks: number;
  open_handoffs: number;
  eligible_contacts: number;
  opted_out_contacts: number;
  outcome_breakdown: { outcome: string; count: number }[];
  daily_calls: { day: string; count: number }[];
};

export type WorkspaceData = {
  user: WorkspaceUser;
  company: CompanyRecord;
  settings: SettingsRecord;
  faqs: FaqRecord[];
  numbers: PhoneNumberRecord[];
  contacts: ContactRecord[];
  campaigns: CampaignRecord[];
  calls: CallRecord[];
  leads: LeadRecord[];
  callbacks: CallbackRecord[];
  handoffs: HandoffRecord[];
  analytics: AnalyticsRecord;
  providerMode: "mock" | "vapi";
  capabilities: {
    recordingReady: boolean;
    storageConfigured: boolean;
  };
};

export type SettingsFormState = {
  company: string;
  timezone: string;
  instructions: string;
  supportGreeting: string;
  salesGreeting: string;
  allowedStart: number;
  allowedEnd: number;
  recordingEnabled: boolean;
  voiceId: string;
  modelName: string;
  language: string;
  maxDurationSeconds: number;
};

export const WORKSPACE_TABS = [
  "Overview",
  "Company & agent",
  "FAQs",
  "Sandbox",
  "Numbers",
  "Contacts",
  "Campaigns",
  "Calls",
  "Follow-ups",
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

export type ActionFn = (
  path: string,
  payload: Record<string, unknown>,
  success?: string,
) => Promise<boolean>;

export const ui = {
  field:
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-slate-950 focus:ring-2 focus:ring-slate-900/10",
  button:
    "inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50",
  buttonSecondary:
    "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50",
  card: "rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.28)]",
};

export async function downloadWorkspaceCsv(
  kind: "calls" | "contacts" | "leads",
) {
  const res = await fetch(`/api/app/export?kind=${kind}`, {
    cache: "no-store",
  });
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `callagentix-${kind}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
