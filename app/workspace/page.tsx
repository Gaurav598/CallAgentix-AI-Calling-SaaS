"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { AgentTab } from "@/components/workspace/AgentTab";
import { AuthScreen } from "@/components/workspace/AuthScreen";
import { CallsTab } from "@/components/workspace/CallsTab";
import { CampaignsTab } from "@/components/workspace/CampaignsTab";
import { ContactsTab } from "@/components/workspace/ContactsTab";
import { FaqsTab } from "@/components/workspace/FaqsTab";
import { FollowupsTab } from "@/components/workspace/FollowupsTab";
import { NumbersTab } from "@/components/workspace/NumbersTab";
import { OverviewTab } from "@/components/workspace/OverviewTab";
import { SandboxTab } from "@/components/workspace/SandboxTab";
import {
  WORKSPACE_TABS,
  ui,
  type SettingsFormState,
  type WorkspaceData,
  type WorkspaceTab,
} from "@/components/workspace/types";

const EMPTY_SETTINGS: SettingsFormState = {
  company: "",
  timezone: "Asia/Kolkata",
  instructions: "",
  supportGreeting: "Hello, how can I help you?",
  salesGreeting: "Hello, is now a good time to talk?",
  allowedStart: 9,
  allowedEnd: 18,
  recordingEnabled: false,
  voiceId: "Elliot",
  modelName: "gpt-4o-mini",
  language: "en",
  maxDurationSeconds: 900,
};

export default function Workspace() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<WorkspaceTab>("Overview");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<SettingsFormState>(EMPTY_SETTINGS);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/app/bootstrap", { cache: "no-store" });
      if (res.ok) {
        const fresh = (await res.json()) as WorkspaceData;
        setData(fresh);
        setSettings({
          company: fresh.company.name,
          timezone: fresh.company.timezone,
          instructions: fresh.settings.instructions,
          supportGreeting: fresh.settings.support_greeting,
          salesGreeting: fresh.settings.sales_greeting,
          allowedStart: fresh.settings.allowed_start,
          allowedEnd: fresh.settings.allowed_end,
          recordingEnabled: fresh.settings.recording_enabled,
          voiceId: fresh.settings.voice_id || "Elliot",
          modelName: fresh.settings.model_name || "gpt-4o-mini",
          language: fresh.settings.language || "en",
          maxDurationSeconds: fresh.settings.max_duration_seconds || 900,
        });
      } else {
        setData(null);
        if (res.status === 503) {
          setError(
            "Database unavailable. Configure DATABASE_URL and run migrations.",
          );
        }
      }
    } catch {
      setData(null);
      setError("Network error while loading workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial server bootstrap fetch; state updates run asynchronously after resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function action(
    path: string,
    payload: Record<string, unknown>,
    success = "Saved",
  ) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/app/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await res.json()) as {
        error?: string;
        imported?: number;
        skippedOptedOut?: number;
        errors?: string[];
      };
      if (!res.ok) throw new Error(result.error || "Request failed");
      if (path === "contacts-import" && typeof result.imported === "number") {
        const extra = [
          result.skippedOptedOut
            ? `${result.skippedOptedOut} opted-out skipped`
            : "",
          result.errors?.length ? `${result.errors.length} rows invalid` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        setMessage(
          `Imported ${result.imported} contact${result.imported === 1 ? "" : "s"}${extra ? ` (${extra})` : ""}.`,
        );
      } else {
        setMessage(success);
      }
      await refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setData(null);
      setSettings(EMPTY_SETTINGS);
      setTab("Overview");
      setError("");
      setMessage("");
    }
  }

  if (loading) {
    return (
      <main
        id="main-content"
        className="min-h-screen flex items-center justify-center bg-[#f4f7fb] text-sm font-medium text-slate-600"
      >
        Loading workspace…
      </main>
    );
  }

  if (!data) {
    return <AuthScreen onSignedIn={refresh} initialError={error} />;
  }

  const openFollowups =
    data.analytics.open_leads +
    data.analytics.open_callbacks +
    data.analytics.open_handoffs;

  return (
    <main
      id="main-content"
      className="min-h-screen bg-[#f4f7fb] text-slate-900"
    >
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="site-shell flex min-h-16 items-center justify-between gap-4">
          <Link href="/">
            <Logo size="md" />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-slate-500">
              {data.company.name} · {data.user.name}
            </span>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={busy}
              className={ui.buttonSecondary}
              aria-label="Refresh workspace data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="text-xs font-semibold underline text-slate-700 hover:text-slate-950"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="site-shell py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-label mb-2">CallAgentix workspace</p>
            <h1 className="headline text-3xl sm:text-4xl">
              Your calling operation
            </h1>
          </div>
          <span
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              data.providerMode === "mock"
                ? "bg-amber-100 text-amber-900"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {data.providerMode === "mock"
              ? "SAFE MOCK MODE · no calls placed"
              : "VAPI MODE · live calls enabled"}
          </span>
        </div>

        <nav
          className="mb-6 flex flex-wrap gap-2"
          aria-label="Workspace sections"
        >
          {WORKSPACE_TABS.map((item) => {
            const badge =
              item === "Calls" && data.analytics.needs_review > 0
                ? String(data.analytics.needs_review)
                : item === "Follow-ups" && openFollowups > 0
                  ? String(openFollowups)
                  : item === "Company & agent" && data.settings.knowledge_dirty
                    ? "•"
                    : null;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setTab(item);
                  setMessage("");
                  setError("");
                }}
                aria-current={tab === item ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === item
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
                }`}
              >
                {item}
                {badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold ${
                      tab === item
                        ? "bg-white/20 text-white"
                        : badge === "•"
                          ? "bg-amber-200 text-amber-900"
                          : "bg-slate-200 text-slate-900"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          >
            {message}
          </p>
        )}

        {tab === "Overview" && <OverviewTab data={data} onNavigate={setTab} />}
        {tab === "Company & agent" && (
          <AgentTab
            data={data}
            settings={settings}
            setSettings={setSettings}
            busy={busy}
            action={action}
          />
        )}
        {tab === "FAQs" && <FaqsTab data={data} busy={busy} action={action} />}
        {tab === "Sandbox" && <SandboxTab data={data} />}
        {tab === "Numbers" && (
          <NumbersTab data={data} busy={busy} action={action} />
        )}
        {tab === "Contacts" && (
          <ContactsTab data={data} busy={busy} action={action} />
        )}
        {tab === "Campaigns" && (
          <CampaignsTab data={data} busy={busy} action={action} />
        )}
        {tab === "Calls" && <CallsTab data={data} busy={busy} action={action} />}
        {tab === "Follow-ups" && (
          <FollowupsTab data={data} busy={busy} action={action} />
        )}
      </div>
    </main>
  );
}
