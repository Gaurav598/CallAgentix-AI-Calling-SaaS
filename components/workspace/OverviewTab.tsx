"use client";

import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { ui, type WorkspaceData, type WorkspaceTab } from "./types";

export function OverviewTab({
  data,
  onNavigate,
}: {
  data: WorkspaceData;
  onNavigate: (tab: WorkspaceTab) => void;
}) {
  const { analytics } = data;
  const openFollowups =
    analytics.open_leads + analytics.open_callbacks + analytics.open_handoffs;
  const maxDaily = Math.max(1, ...analytics.daily_calls.map((d) => d.count));
  const maxOutcome = Math.max(
    1,
    ...analytics.outcome_breakdown.map((o) => o.count),
  );

  const checklist: {
    label: string;
    done: boolean;
    tab: WorkspaceTab;
    hint: string;
  }[] = [
    {
      label: "Configure company instructions & greetings",
      done: Boolean(data.settings.instructions?.trim()),
      tab: "Company & agent",
      hint: data.settings.knowledge_dirty
        ? "Unpublished FAQ changes — re-save agents"
        : "Prompt ready",
    },
    {
      label: "Add FAQs to knowledge base",
      done: data.faqs.length > 0,
      tab: "FAQs",
      hint: `${data.faqs.length} FAQ${data.faqs.length === 1 ? "" : "s"} saved`,
    },
    {
      label: "Test responses in browser sandbox",
      done: data.faqs.length > 0 && Boolean(data.settings.instructions?.trim()),
      tab: "Sandbox",
      hint: "Zero call history pollution",
    },
    {
      label: "Connect a Vapi phone number",
      done: data.numbers.length > 0,
      tab: "Numbers",
      hint: `${data.numbers.length} connected`,
    },
    {
      label: "Add consented contacts & create campaign",
      done: data.contacts.length > 0 && data.campaigns.length > 0,
      tab: data.contacts.length === 0 ? "Contacts" : "Campaigns",
      hint: `${analytics.eligible_contacts} eligible · ${data.campaigns.length} campaigns`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Total calls", value: analytics.total },
          { label: "Ended", value: analytics.ended },
          { label: "Inbound", value: analytics.inbound },
          { label: "Needs review", value: analytics.needs_review },
          { label: "Open follow-ups", value: openFollowups },
          {
            label: "Provider cost",
            value: `$${Number(analytics.cost).toFixed(2)}`,
          },
        ].map((kpi) => (
          <div className={ui.card} key={kpi.label}>
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-950">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className={`${ui.card} lg:col-span-7`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                7-day call volume
              </h2>
              <p className="text-xs text-slate-500">
                Total minutes recorded: {Number(analytics.minutes).toFixed(1)}{" "}
                min · Outbound: {analytics.outbound}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("Calls")}
              className="text-xs font-semibold text-slate-700 hover:text-slate-950 inline-flex items-center gap-1"
            >
              View calls <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
            {analytics.daily_calls.map((bucket) => {
              const pct = Math.round((bucket.count / maxDaily) * 100);
              return (
                <div
                  key={bucket.day}
                  className="flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span className="text-[11px] font-semibold tabular-nums text-slate-700">
                    {bucket.count}
                  </span>
                  <div className="w-full max-w-[36px] flex-1 bg-slate-100 rounded-lg overflow-hidden flex items-end">
                    <div
                      className="w-full bg-slate-900 rounded-lg transition-all"
                      style={{ height: `${bucket.count === 0 ? 4 : Math.max(pct, 10)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {bucket.day.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${ui.card} lg:col-span-5`}>
          <h2 className="text-base font-semibold text-slate-950 mb-1">
            Reviewed outcomes
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Distribution of completed calls
          </p>
          {analytics.outcome_breakdown.length ? (
            <div className="space-y-3">
              {analytics.outcome_breakdown.map((item) => {
                const width = Math.max(
                  8,
                  Math.round((item.count / maxOutcome) * 100),
                );
                return (
                  <div key={item.outcome} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 capitalize">
                        {item.outcome.replaceAll("_", " ")}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-950">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1f8a9a]"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
              No completed calls yet. Test your script in the Sandbox tab or
              connect a Vapi number.
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className={`${ui.card} lg:col-span-8`}>
          <h2 className="text-base font-semibold text-slate-950 mb-3">
            Setup checklist
          </h2>
          <ul className="divide-y divide-slate-100">
            {checklist.map((step) => (
              <li
                key={step.label}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex items-start gap-2.5">
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-medium ${step.done ? "text-slate-900" : "text-slate-700"}`}
                    >
                      {step.label}
                    </p>
                    <p className="text-xs text-slate-500">{step.hint}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(step.tab)}
                  className={ui.buttonSecondary}
                >
                  Open
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${ui.card} lg:col-span-4 space-y-3`}>
          <h2 className="text-base font-semibold text-slate-950">
            System readiness
          </h2>
          <StatusRow
            label="Provider mode"
            value={data.providerMode === "vapi" ? "Live Vapi" : "Safe Mock"}
            ok={data.providerMode === "vapi"}
          />
          <StatusRow
            label="Recording consent & S3"
            value={
              data.capabilities.recordingReady
                ? "Ready"
                : data.capabilities.storageConfigured
                  ? "Consent flag missing"
                  : "Not configured"
            }
            ok={data.capabilities.recordingReady}
          />
          <StatusRow
            label="Support agent"
            value={
              data.settings.support_assistant_id ? "Provisioned" : "Mock / local"
            }
            ok={Boolean(data.settings.support_assistant_id)}
          />
          <StatusRow
            label="Sales agent"
            value={
              data.settings.sales_assistant_id ? "Provisioned" : "Mock / local"
            }
            ok={Boolean(data.settings.sales_assistant_id)}
          />
          <StatusRow
            label="Opted-out contacts"
            value={String(analytics.opted_out_contacts)}
            ok
          />
        </div>
      </div>
    </div>
  );
}

function StatusRow({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
      <span className="text-slate-600">{label}</span>
      <span
        className={`font-semibold ${ok ? "text-emerald-700" : "text-amber-700"}`}
      >
        {value}
      </span>
    </div>
  );
}
