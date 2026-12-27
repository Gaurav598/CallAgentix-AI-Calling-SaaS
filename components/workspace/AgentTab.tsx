"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Eye } from "lucide-react";
import {
  COMMON_TIMEZONES,
  LANGUAGE_LABELS,
  MODEL_OPTIONS,
  VOICE_OPTIONS,
  buildAssistantSystemPrompt,
} from "@/lib/prompt";
import {
  ui,
  type ActionFn,
  type SettingsFormState,
  type WorkspaceData,
} from "./types";

export function AgentTab({
  data,
  settings,
  setSettings,
  busy,
  action,
}: {
  data: WorkspaceData;
  settings: SettingsFormState;
  setSettings: (next: SettingsFormState) => void;
  busy: boolean;
  action: ActionFn;
}) {
  const [previewKind, setPreviewKind] = useState<"support" | "sales">(
    "support",
  );

  const timezoneOptions = useMemo(() => {
    const set = new Set<string>(COMMON_TIMEZONES);
    if (settings.timezone) set.add(settings.timezone);
    return Array.from(set);
  }, [settings.timezone]);

  const livePrompt = useMemo(
    () =>
      buildAssistantSystemPrompt({
        company: settings.company || data.company.name,
        instructions: settings.instructions,
        faqs: data.faqs.slice(0, 50),
        kind: previewKind,
        language: settings.language,
      }),
    [settings, data.company.name, data.faqs, previewKind],
  );

  return (
    <div className="grid gap-5 xl:grid-cols-12 items-start">
      <form
        className={`${ui.card} xl:col-span-7 space-y-4`}
        onSubmit={(e) => {
          e.preventDefault();
          void action("settings", settings, "Company and agent saved");
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-950">
            Company and voice agents
          </h2>
          {data.settings.knowledge_dirty && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5" /> Unpublished FAQ changes
            </span>
          )}
        </div>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Company name</span>
          <input
            className={ui.field}
            value={settings.company}
            onChange={(e) =>
              setSettings({ ...settings, company: e.target.value })
            }
            maxLength={120}
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Agent instructions</span>
          <textarea
            className={ui.field}
            rows={5}
            maxLength={12000}
            value={settings.instructions}
            onChange={(e) =>
              setSettings({ ...settings, instructions: e.target.value })
            }
            placeholder="Describe your product, tone, escalation rules, and what the agent should never promise."
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Support greeting</span>
            <input
              className={ui.field}
              maxLength={500}
              value={settings.supportGreeting}
              onChange={(e) =>
                setSettings({ ...settings, supportGreeting: e.target.value })
              }
              required
            />
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Sales greeting</span>
            <input
              className={ui.field}
              maxLength={500}
              value={settings.salesGreeting}
              onChange={(e) =>
                setSettings({ ...settings, salesGreeting: e.target.value })
              }
              required
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Voice</span>
            <select
              className={ui.field}
              value={settings.voiceId}
              onChange={(e) =>
                setSettings({ ...settings, voiceId: e.target.value })
              }
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>LLM model</span>
            <select
              className={ui.field}
              value={settings.modelName}
              onChange={(e) =>
                setSettings({ ...settings, modelName: e.target.value })
              }
            >
              {MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Preferred language</span>
            <select
              className={ui.field}
              value={settings.language}
              onChange={(e) =>
                setSettings({ ...settings, language: e.target.value })
              }
            >
              {Object.entries(LANGUAGE_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <label className="block space-y-1 text-sm font-medium text-slate-800 sm:col-span-2">
            <span>Company timezone</span>
            <select
              className={ui.field}
              value={settings.timezone}
              onChange={(e) =>
                setSettings({ ...settings, timezone: e.target.value })
              }
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>From hour</span>
            <input
              className={ui.field}
              type="number"
              min={0}
              max={23}
              value={settings.allowedStart}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  allowedStart: Number(e.target.value),
                })
              }
            />
          </label>
          <label className="block space-y-1 text-sm font-medium text-slate-800">
            <span>Until hour</span>
            <input
              className={ui.field}
              type="number"
              min={1}
              max={24}
              value={settings.allowedEnd}
              onChange={(e) =>
                setSettings({ ...settings, allowedEnd: Number(e.target.value) })
              }
            />
          </label>
        </div>

        <label className="block space-y-1.5 text-sm font-medium text-slate-800">
          <div className="flex justify-between">
            <span>Max call duration</span>
            <span className="font-mono text-xs text-slate-500">
              {settings.maxDurationSeconds}s (
              {Math.round(settings.maxDurationSeconds / 60)} min)
            </span>
          </div>
          <input
            type="range"
            min={60}
            max={1800}
            step={60}
            value={settings.maxDurationSeconds}
            onChange={(e) =>
              setSettings({
                ...settings,
                maxDurationSeconds: Number(e.target.value),
              })
            }
            className="w-full accent-slate-950"
          />
        </label>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
          <label className="flex items-start gap-2.5 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              className="mt-1"
              checked={settings.recordingEnabled}
              disabled={
                !data.capabilities.recordingReady && !settings.recordingEnabled
              }
              onChange={(e) =>
                setSettings({ ...settings, recordingEnabled: e.target.checked })
              }
            />
            <span>Record calls only with Vapi consent plan</span>
          </label>
          <p className="text-xs text-slate-500 pl-6">
            {data.capabilities.recordingReady
              ? "Recording consent and private S3 storage are configured."
              : "Disabled until operator configures VAPI_RECORDING_CONSENT_CONFIGURED=true and private S3 storage."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button disabled={busy} className={ui.button}>
            Save &amp; publish agents
          </button>
          <p className="text-[11px] font-mono text-slate-500">
            Support: {data.settings.support_assistant_id || "mock"} · Sales:{" "}
            {data.settings.sales_assistant_id || "mock"}
          </p>
        </div>
      </form>

      <div className={`${ui.card} xl:col-span-5 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-950">
              Live system prompt preview
            </h3>
          </div>
          <div className="flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-[11px] font-semibold">
            {(["support", "sales"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreviewKind(k)}
                className={`rounded-md px-2.5 py-1 capitalize ${
                  previewKind === k
                    ? "bg-slate-950 text-white"
                    : "text-slate-600"
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Exact prompt generated by <code className="font-mono">lib/prompt.ts</code>{" "}
          and sent to Vapi ({Math.min(data.faqs.length, 50)} / {data.faqs.length}{" "}
          FAQs included).
        </p>
        {data.faqs.length > 50 && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Only the 50 most recent FAQs are injected into the prompt.
          </p>
        )}
        <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 font-mono">
          {livePrompt}
        </pre>
      </div>
    </div>
  );
}
