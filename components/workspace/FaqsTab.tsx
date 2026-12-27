"use client";

import { FormEvent, useState } from "react";
import { Pencil, Search, Trash2, X } from "lucide-react";
import { FAQ_CATEGORIES } from "@/lib/prompt";
import { ui, type ActionFn, type FaqRecord, type WorkspaceData } from "./types";

export function FaqsTab({
  data,
  busy,
  action,
}: {
  data: WorkspaceData;
  busy: boolean;
  action: ActionFn;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editing, setEditing] = useState<FaqRecord | null>(null);

  const filtered = data.faqs.filter((f) => {
    const matchesCat =
      categoryFilter === "all" || (f.category || "general") === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      f.question.toLowerCase().includes(q) ||
      f.answer.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await action(
      "faqs",
      {
        question: f.get("question"),
        answer: f.get("answer"),
        category: f.get("category") || "general",
      },
      "FAQ added. Save & publish agents to push updated knowledge.",
    );
    if (ok) form.reset();
  };

  const handleUpdate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    const ok = await action(
      "faq-update",
      {
        id: editing.id,
        question: editing.question,
        answer: editing.answer,
        category: editing.category || "general",
      },
      "FAQ updated. Save & publish agents to push updated knowledge.",
    );
    if (ok) setEditing(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      <form
        className={`${ui.card} lg:col-span-5 space-y-4`}
        onSubmit={handleCreate}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-950">Add knowledge</h2>
          <span className="text-[11px] font-mono text-slate-500">
            {data.faqs.length} / 50 prompt slots
          </span>
        </div>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Category</span>
          <select className={ui.field} name="category" defaultValue="general">
            {FAQ_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Question</span>
          <input
            className={ui.field}
            name="question"
            maxLength={500}
            placeholder="e.g., What are your support hours?"
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium text-slate-800">
          <span>Answer</span>
          <textarea
            className={ui.field}
            name="answer"
            rows={4}
            maxLength={3000}
            placeholder="Write a clear, factual response the agent can quote."
            required
          />
        </label>

        <button disabled={busy} className={ui.button}>
          Add FAQ
        </button>
      </form>

      <div className={`${ui.card} lg:col-span-7 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950">
            Knowledge base ({filtered.length})
          </h2>
          {data.settings.knowledge_dirty && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              Re-save agents to publish
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${ui.field} pl-9`}
              placeholder="Search questions or answers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={`${ui.field} w-auto`}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {FAQ_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {filtered.length ? (
          <div className="space-y-3">
            {filtered.map((f) =>
              editing?.id === f.id ? (
                <form
                  key={f.id}
                  onSubmit={handleUpdate}
                  className="rounded-xl border border-slate-900/20 bg-slate-50 p-3.5 space-y-2.5"
                >
                  <select
                    className={ui.field}
                    value={editing.category || "general"}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value })
                    }
                  >
                    {FAQ_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    className={ui.field}
                    value={editing.question}
                    maxLength={500}
                    onChange={(e) =>
                      setEditing({ ...editing, question: e.target.value })
                    }
                    required
                  />
                  <textarea
                    className={ui.field}
                    rows={3}
                    maxLength={3000}
                    value={editing.answer}
                    onChange={(e) =>
                      setEditing({ ...editing, answer: e.target.value })
                    }
                    required
                  />
                  <div className="flex gap-2">
                    <button disabled={busy} className={ui.button}>
                      Save FAQ
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className={ui.buttonSecondary}
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-200 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-sm text-slate-950">
                      {f.question}
                    </p>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 shrink-0">
                      {f.category || "general"}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-600">
                    {f.answer}
                  </p>
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing({ ...f })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-950"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900"
                      onClick={() =>
                        void action(
                          "faq-delete",
                          { id: f.id },
                          "FAQ deleted. Re-save agents to publish updated knowledge.",
                        )
                      }
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No FAQs match your current filter.
          </p>
        )}
      </div>
    </div>
  );
}
