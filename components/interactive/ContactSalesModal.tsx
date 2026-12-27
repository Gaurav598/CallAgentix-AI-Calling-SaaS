"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2 } from "lucide-react";

interface ContactSalesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INITIAL_FORM = {
  name: "",
  email: "",
  company: "",
  useCase: "Outbound sales campaigns",
  message: "",
  website: "", // honeypot
};

type SubmitState =
  | { status: "idle" }
  | { status: "saved"; id: string }
  | { status: "preview" };

export function ContactSalesModal({ isOpen, onClose }: ContactSalesModalProps) {
  const nameId = useId();
  const emailId = useId();
  const companyId = useId();
  const useCaseId = useId();
  const messageId = useId();

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SubmitState>({ status: "idle" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as {
        saved?: boolean;
        id?: string;
        preview?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit request.");
      }
      if (data.saved && data.id) {
        setResult({ status: "saved", id: data.id });
      } else {
        setResult({ status: "preview" });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setForm(INITIAL_FORM);
    setError("");
    setResult({ status: "idle" });
    onClose();
  };

  const done = result.status !== "idle";

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        result.status === "saved"
          ? "Demo request received"
          : result.status === "preview"
            ? "Preview complete"
            : "Request a live demo"
      }
      description={
        result.status === "saved"
          ? "Your request was saved to our database. You can also start configuring agents immediately inside the workspace."
          : result.status === "preview"
            ? "No database is configured in this deployment, so your details were validated locally and not stored."
            : "Tell us about your sales or support calling workflow. Saved requests go directly to PostgreSQL when connected."
      }
    >
      {done ? (
        <div className="space-y-5 text-center py-3">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          {result.status === "saved" && (
            <p className="text-xs font-mono text-slate-500">
              Reference ID: {result.id.slice(0, 8)}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/workspace"
              onClick={handleClose}
              className="btn-primary flex-1 justify-center"
            >
              Open workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Button
              onClick={handleClose}
              variant="secondary"
              size="lg"
              className="flex-1 justify-center rounded-full"
            >
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {/* Honeypot field for bots */}
          <div className="hidden" aria-hidden>
            <label htmlFor="website-field">Website</label>
            <input
              id="website-field"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={nameId}
                className="text-xs font-semibold text-slate-700 block mb-1.5"
              >
                Full name
              </label>
              <input
                id={nameId}
                required
                maxLength={120}
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-950 text-sm focus:bg-white focus:outline-none focus:border-slate-900"
                placeholder="Your name"
              />
            </div>
            <div>
              <label
                htmlFor={companyId}
                className="text-xs font-semibold text-slate-700 block mb-1.5"
              >
                Company
              </label>
              <input
                id={companyId}
                required
                maxLength={120}
                type="text"
                autoComplete="organization"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-950 text-sm focus:bg-white focus:outline-none focus:border-slate-900"
                placeholder="Company name"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={emailId}
              className="text-xs font-semibold text-slate-700 block mb-1.5"
            >
              Work email
            </label>
            <input
              id={emailId}
              required
              maxLength={254}
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-950 text-sm focus:bg-white focus:outline-none focus:border-slate-900"
              placeholder="you@company.com"
            />
          </div>

          <div>
            <label
              htmlFor={useCaseId}
              className="text-xs font-semibold text-slate-700 block mb-1.5"
            >
              Primary use case
            </label>
            <select
              id={useCaseId}
              value={form.useCase}
              onChange={(e) => setForm({ ...form, useCase: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-950 text-sm focus:bg-white focus:outline-none focus:border-slate-900"
            >
              <option>Outbound sales campaigns</option>
              <option>Inbound customer support</option>
              <option>Both sales and support</option>
            </select>
          </div>

          <div>
            <label
              htmlFor={messageId}
              className="text-xs font-semibold text-slate-700 block mb-1.5"
            >
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id={messageId}
              rows={3}
              maxLength={1500}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-950 text-sm focus:bg-white focus:outline-none focus:border-slate-900 resize-none"
              placeholder="Languages, call volume, or telephony provider..."
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={submitting}
            className="w-full justify-center"
          >
            Submit demo request
          </Button>
        </form>
      )}
    </Modal>
  );
}
