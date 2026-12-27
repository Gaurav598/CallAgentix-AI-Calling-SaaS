"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ui } from "./types";

export function AuthScreen({
  onSignedIn,
  initialError = "",
}: {
  onSignedIn: () => Promise<void>;
  initialError?: string;
}) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const f = new FormData(event.currentTarget);
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(f)),
      });
      const result = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(result.error || "Unable to sign in");
        return;
      }
      await onSignedIn();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main-content" className="min-h-screen bg-[#f4f7fb] px-4 py-12">
      <div className="mx-auto max-w-md">
        <div className="flex items-center justify-between">
          <Link href="/">
            <Logo size="md" />
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-slate-600 hover:text-slate-950"
          >
            ← Back to site
          </Link>
        </div>

        <div className={`${ui.card} mt-8 space-y-5`}>
          <div>
            <p className="section-label mb-2">Workspace access</p>
            <h1 className="headline text-3xl">
              {mode === "register" ? "Create your account" : "Welcome back"}
            </h1>
            <p className="text-xs text-slate-500 mt-1.5">
              Each company gets an isolated PostgreSQL workspace with safe mock
              mode enabled by default.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <label className="block space-y-1 text-sm font-medium text-slate-800">
                  <span>Your name</span>
                  <input
                    className={ui.field}
                    name="name"
                    autoComplete="name"
                    maxLength={120}
                    required
                  />
                </label>
                <label className="block space-y-1 text-sm font-medium text-slate-800">
                  <span>Company</span>
                  <input
                    className={ui.field}
                    name="company"
                    autoComplete="organization"
                    maxLength={120}
                    required
                  />
                </label>
              </>
            )}
            <label className="block space-y-1 text-sm font-medium text-slate-800">
              <span>Email</span>
              <input
                className={ui.field}
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-800">
              <div className="flex justify-between">
                <span>Password</span>
                {mode === "register" && (
                  <span className="text-[11px] font-normal text-slate-500">
                    Min 12 characters
                  </span>
                )}
              </div>
              <input
                className={ui.field}
                name="password"
                type="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                minLength={mode === "register" ? 12 : 1}
                maxLength={256}
                required
              />
            </label>
            <button disabled={busy} className={`${ui.button} w-full`}>
              {busy
                ? "Please wait…"
                : mode === "register"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <button
            type="button"
            className="text-sm font-semibold underline text-slate-800"
            onClick={() => {
              setMode(mode === "register" ? "login" : "register");
              setError("");
            }}
          >
            {mode === "register"
              ? "Already have an account? Sign in"
              : "New here? Create account"}
          </button>
        </div>
      </div>
    </main>
  );
}
