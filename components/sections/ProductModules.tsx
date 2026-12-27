"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Languages,
  Megaphone,
  Wrench,
} from "lucide-react";
import { DashboardFrame, StatusBadge } from "@/components/product/DashboardFrame";
import { Atmosphere } from "@/components/ui/atmosphere";

const AGENT_SECTIONS = [
  {
    name: "General",
    desc: "Agent identity, company name, active version, and mode.",
    sample: "Ava · Outbound Sales · v3 · Published",
  },
  {
    name: "Company",
    desc: "Core business summary and tone guidelines injected into the prompt.",
    sample: "Edoply Homes develops residential communities in Bengaluru.",
  },
  {
    name: "Products",
    desc: "Structured product catalog facts for accurate answers.",
    sample: "Skyline Residences · 3BHK starting ₹1.45 Cr · Ready Q4",
  },
  {
    name: "Knowledge",
    desc: "Categorized FAQs and policy answers synced straight to Vapi.",
    sample:
      "Q: Which Whitefield 3BHK units are open?\nA: Two units are available for Saturday site visits.",
  },
  {
    name: "Personality",
    desc: "Concise, empathetic tone controls with no aggressive scripts.",
    sample: "Warm, respectful, short sentences, never interrupt.",
  },
  {
    name: "Voice",
    desc: "Per-organization voice profile configurable in the workspace.",
    sample: "Rohan (Indian English, crisp) · fallback: Elliot",
  },
  {
    name: "Languages",
    desc: "Preferred language and code-switching policy (EN, HI, TA, TE, KN…).",
    sample: "Primary: English + Hindi · Match caller preference",
  },
  {
    name: "Sales",
    desc: "Permission-first opener and qualification guardrails.",
    sample: "Ask permission before pitching; respect refusal immediately.",
  },
  {
    name: "Support",
    desc: "Resolve FAQs accurately; escalate unknown issues to a human.",
    sample: "If policy isn't in FAQs, promise a human callback.",
  },
  {
    name: "Safety",
    desc: "Honesty rules preventing fabricated bookings or promises.",
    sample: "Never claim a booking or callback unless confirmed by a human.",
  },
  {
    name: "Call behavior",
    desc: "Weekday calling window, max duration (60–3600s), and timezone.",
    sample: "Asia/Kolkata · Mon–Fri · 09:00–18:00 · Max 15 min",
  },
  {
    name: "Tools",
    desc: "Human-reviewed follow-ups: leads, callbacks, handoffs, opt-out.",
    sample: "All mutations reviewed & confirmed in /workspace.",
  },
  {
    name: "Test agent",
    desc: "Run instant browser sandbox tests against your real saved FAQs.",
    sample: "Zero call history pollution · Optional voice narration",
  },
];

const WIZARD_STEPS = [
  {
    step: "Details",
    rows: [
      ["Campaign", "Edoply Weekend Visit Drive"],
      ["Status", "DRAFT"],
      ["Created by", "Growth Ops Team"],
    ],
  },
  {
    step: "Agent",
    rows: [
      ["Assistant", "Ava · Sales agent"],
      ["Language", "English + Hindi"],
      ["Voice", "Rohan"],
    ],
  },
  {
    step: "Phone",
    rows: [
      ["Line", "Outbound-capable BYO number"],
      ["Provider", "Vapi · Twilio / Telnyx / BYO"],
      ["Fallback", "Inbound-only numbers blocked"],
    ],
  },
  {
    step: "Contacts",
    rows: [
      ["Import", "Bulk CSV with consent column"],
      ["Opted out", "Automatically excluded"],
      ["Format", "Strict E.164 validation"],
    ],
  },
  {
    step: "Objective",
    rows: [
      ["Goal", "Confirm interest in weekend visit"],
      ["Opener", "Permission-first greeting"],
      ["Guardrail", "No unconfirmed bookings"],
    ],
  },
  {
    step: "Rules",
    rows: [
      ["Timezone", "Asia/Kolkata"],
      ["Window", "Weekdays · 10:00–19:00"],
      ["Dispatch", "One eligible call per click"],
    ],
  },
  {
    step: "Review",
    rows: [
      ["Ready check", "Agent published · window open"],
      ["Consent", "100% documented source"],
      ["Mode", "Safe mock / Live Vapi"],
    ],
  },
];

const SUPPORT_ROWS = [
  {
    name: "Priya Nair",
    status: "COMPLETED",
    dur: "4m 12s",
    outcome: "RESOLVED",
    summary: "Rescheduled Saturday site visit to Sunday 11 AM and shared directions.",
  },
  {
    name: "Alex Johnson",
    status: "AI_ACTIVE",
    dur: "1m 04s",
    outcome: "—",
    summary: "Asking about payment schedule and possession timeline for Tower B.",
  },
  {
    name: "Arjun Mehta",
    status: "HUMAN_HANDOFF",
    dur: "6m 40s",
    outcome: "HANDOFF",
    summary: "Requested custom corporate bulk pricing; flagged for account executive.",
  },
];

const CALL_TABS = ["Timeline", "Transcript", "Recording", "Outcome"] as const;
type CallTab = (typeof CALL_TABS)[number];

export function ProductModules() {
  const [agentIdx, setAgentIdx] = useState(3);
  const [wizardIdx, setWizardIdx] = useState(3);
  const [supportIdx, setSupportIdx] = useState(0);
  const [callTab, setCallTab] = useState<CallTab>("Transcript");

  const activeSection = AGENT_SECTIONS[agentIdx];
  const activeStep = WIZARD_STEPS[wizardIdx];
  const activeSupport = SUPPORT_ROWS[supportIdx];

  return (
    <section
      id="product-modules"
      className="relative py-16 md:py-24 border-t border-slate-200/70 overflow-hidden"
    >
      <Atmosphere />
      <div className="site-shell relative z-10 space-y-14">
        <div className="max-w-2xl">
          <p className="section-label mb-3">Interactive product preview</p>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl mb-4 max-w-[16ch]">
            The control plane your team will live in.
          </h2>
          <p className="text-base sm:text-lg text-neutral-700 leading-relaxed font-medium max-w-xl">
            Click through every illustrative module below — or open{" "}
            <span className="font-semibold text-slate-950">/workspace</span> to
            configure your real company data.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="mb-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#050505] text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="headline text-2xl mb-1">
                  Train &amp; publish agents
                </h3>
                <p className="text-sm text-neutral-700 mt-1 font-medium">
                  Click any section chip to inspect how company knowledge,
                  voice, languages, and safety rules shape the live prompt.
                </p>
              </div>
            </div>
            <DashboardFrame
              activeNav="Agents"
              title="Ava"
              description="Edoply Homes outbound sales agent (EN/HI)"
            >
              <div className="flex flex-wrap gap-1.5 mb-3">
                {AGENT_SECTIONS.map((section, i) => (
                  <button
                    key={section.name}
                    type="button"
                    onClick={() => setAgentIdx(i)}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium border transition-colors ${
                      i === agentIdx
                        ? "bg-[#050505] text-white border-[#050505]"
                        : "bg-white text-neutral-700 border-neutral-200 hover:border-slate-400"
                    }`}
                  >
                    {section.name}
                  </button>
                ))}
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-semibold text-slate-900">
                    {activeSection.name}
                  </div>
                  <StatusBadge tone="success">PUBLISHED</StatusBadge>
                </div>
                <div className="text-[11px] text-slate-500 leading-relaxed">
                  {activeSection.desc}
                </div>
                <div className="rounded-md bg-slate-50 border border-slate-100 px-3 py-2 text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {activeSection.sample}
                </div>
              </div>
            </DashboardFrame>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.08 }}
          >
            <div className="mb-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#050505] text-white flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="headline text-2xl mb-1">
                  Outbound sales campaigns
                </h3>
                <p className="text-sm text-neutral-700 mt-1 font-medium">
                  Step through the seven-stage campaign flow — with strict E.164
                  and documented-consent checks.
                </p>
              </div>
            </div>
            <DashboardFrame
              activeNav="Sales"
              title="Create campaign"
              description={`Step ${wizardIdx + 1} of ${WIZARD_STEPS.length} · ${activeStep.step}`}
            >
              <div className="flex flex-wrap gap-1.5 mb-4">
                {WIZARD_STEPS.map((item, i) => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setWizardIdx(i)}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition-colors ${
                      i === wizardIdx
                        ? "bg-[#050505] text-white"
                        : i < wizardIdx
                          ? "bg-slate-200 text-slate-900 hover:bg-slate-300"
                          : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                    }`}
                  >
                    {item.step}
                  </button>
                ))}
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5 text-[12px] min-h-[126px]">
                {activeStep.rows.map(([label, value]) => (
                  <Row key={label} label={label} value={value} />
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setWizardIdx((v) => Math.max(0, v - 1))}
                  disabled={wizardIdx === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="text-[10px] text-slate-400 font-mono">
                  {wizardIdx + 1} / {WIZARD_STEPS.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setWizardIdx((v) =>
                      Math.min(WIZARD_STEPS.length - 1, v + 1),
                    )
                  }
                  disabled={wizardIdx === WIZARD_STEPS.length - 1}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#050505] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </DashboardFrame>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="mb-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#050505] text-white flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div>
                <h3 className="headline text-2xl mb-1">
                  Inbound customer support
                </h3>
                <p className="text-sm text-neutral-700 mt-1 font-medium">
                  Select any caller row below to inspect its summary, duration,
                  and outcome state.
                </p>
              </div>
            </div>
            <DashboardFrame
              activeNav="Customer Support"
              title="Customer Support"
              description="Inbound support calls handled by your trained support agent"
            >
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="grid grid-cols-5 gap-2 px-3 py-2 border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <span className="col-span-2">Customer</span>
                  <span>Status</span>
                  <span>Duration</span>
                  <span>Outcome</span>
                </div>
                {SUPPORT_ROWS.map((row, idx) => (
                  <button
                    key={row.name}
                    type="button"
                    onClick={() => setSupportIdx(idx)}
                    className={`w-full text-left grid grid-cols-5 gap-2 px-3 py-2.5 border-b border-slate-50 last:border-0 text-[11px] transition-colors ${
                      idx === supportIdx ? "bg-slate-100/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="col-span-2 font-medium text-slate-900">
                      {row.name}
                    </span>
                    <span>
                      <StatusBadge>{row.status}</StatusBadge>
                    </span>
                    <span className="text-slate-500 tabular-nums self-center">
                      {row.dur}
                    </span>
                    <span className="text-slate-600 self-center">
                      {row.outcome}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                  Summary · {activeSupport.name}
                </div>
                <p className="text-[12px] text-slate-700 leading-relaxed">
                  {activeSupport.summary}
                </p>
              </div>
            </DashboardFrame>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.08 }}
          >
            <div className="mb-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#050505] text-white flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h3 className="headline text-2xl mb-1">
                  Call detail · transcript &amp; outcome
                </h3>
                <p className="text-sm text-neutral-700 mt-1 font-medium">
                  Switch between timeline, transcript, recording consent status,
                  and human-reviewed outcome.
                </p>
              </div>
            </div>
            <DashboardFrame
              activeNav="Sales"
              title="Riya Sharma"
              description="OUTBOUND · illustrative call record"
            >
              <div className="flex flex-wrap gap-1.5 mb-3">
                <StatusBadge>COMPLETED</StatusBadge>
                <StatusBadge tone="accent">INTERESTED</StatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {[
                  ["Agent", "Ava"],
                  ["Campaign", "Weekend Visit Drive"],
                  ["Duration", "3m 48s"],
                  ["Language", "EN → HI"],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-lg border border-slate-200 bg-white p-2.5"
                  >
                    <div className="text-[10px] text-slate-400">{k}</div>
                    <div className="text-[12px] font-medium text-slate-900">
                      {v}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2.5 text-[10px] font-medium">
                {CALL_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setCallTab(tab)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      tab === callTab
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              {callTab === "Transcript" && (
                <div className="space-y-2">
                  <Turn
                    speaker="CUSTOMER · EN"
                    text="Hi — I saw Skyline Residences in Whitefield. Any 3BHK left?"
                  />
                  <Turn
                    speaker="AGENT · EN"
                    text="Yes, two units are open. Would you like a human advisor to confirm Saturday 11 AM?"
                  />
                  <Turn
                    speaker="CUSTOMER · HI"
                    text="Haan, Saturday theek hai."
                  />
                </div>
              )}
              {callTab === "Timeline" && (
                <div className="space-y-1.5 rounded-md border border-slate-200 bg-white p-3 text-[11px] text-slate-700">
                  <div>00:00 · status-update → queued</div>
                  <div>00:04 · status-update → ringing</div>
                  <div>00:11 · status-update → in-progress</div>
                  <div>03:48 · end-of-call-report stored idempotently</div>
                </div>
              )}
              {callTab === "Recording" && (
                <div className="rounded-md border border-slate-200 bg-white p-3.5 text-[11px] text-slate-700 space-y-2">
                  <StatusBadge tone="warning">
                    CONSENT-GATED · PRIVATE S3
                  </StatusBadge>
                  <p className="leading-relaxed">
                    Recordings stay off by default. Only calls with{" "}
                    <code className="font-mono text-[10px]">
                      recordingConsent.grantedAt
                    </code>{" "}
                    are copied to tenant-prefixed S3 storage and streamed via
                    authenticated byte-range routes.
                  </p>
                </div>
              )}
              {callTab === "Outcome" && (
                <div className="rounded-md border border-slate-200 bg-white p-3.5 text-[11px] text-slate-700 space-y-1.5">
                  <Row label="Reviewed outcome" value="interested" />
                  <Row label="Lead created" value="Yes (manual review)" />
                  <Row label="Callback scheduled" value="Tomorrow 5:00 PM IST" />
                  <Row label="Handoff required" value="No" />
                </div>
              )}
            </DashboardFrame>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Feature
            icon={Languages}
            title="Built for multilingual teams"
            body="Per-org language instructions covering EN, EN+HI code-switching, Hindi, Tamil, Telugu, Kannada, Marathi, and Bengali."
          />
          <Feature
            icon={Wrench}
            title="Consent-first operations"
            body="Documented consent sources, instant opt-out suppression, weekday calling windows, and CSV import/export built in."
          />
        </div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-slate-600">
      <span>{label}</span>
      <span className="font-medium text-slate-900 text-right">{value}</span>
    </div>
  );
}

function Turn({ speaker, text }: { speaker: string; text: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400 mb-1">
        {speaker}
      </div>
      <div className="text-[12px] text-slate-800 leading-relaxed">{text}</div>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-slate-800" />
        </div>
        <div>
          <h3 className="headline text-xl mb-1">{title}</h3>
          <p className="text-sm text-neutral-700 leading-relaxed font-medium">
            {body}
          </p>
        </div>
      </div>
    </div>
  );
}
