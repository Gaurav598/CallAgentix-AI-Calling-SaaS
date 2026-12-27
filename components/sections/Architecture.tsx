"use client";

import React from "react";
import { motion } from "framer-motion";
import { Atmosphere } from "@/components/ui/atmosphere";

const NODES = [
  { id: "org", label: "Organization", sub: "Multi-tenant Auth", x: 10, y: 46 },
  { id: "agent", label: "Agents + FAQs", sub: "Voice · Prompt", x: 30, y: 24 },
  { id: "campaign", label: "Consent Guard", sub: "Window · Opt-out", x: 50, y: 46 },
  { id: "vapi", label: "Vapi Adapter", sub: "SIP / Twilio / BYO", x: 70, y: 24 },
  { id: "webhooks", label: "Webhooks + S3", sub: "Idempotent · Audio", x: 70, y: 68 },
  { id: "review", label: "Review Loop", sub: "Leads · Callbacks", x: 90, y: 46 },
];

export function Architecture() {
  return (
    <section
      id="architecture"
      className="relative py-16 md:py-24 overflow-hidden border-t border-slate-200/70"
    >
      <Atmosphere />
      <div className="site-shell relative z-10">
        <div className="max-w-2xl mb-10">
          <p className="section-label mb-3">Platform architecture</p>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl mb-4 max-w-[14ch]">
            Control plane. Voice runtime. One loop.
          </h2>
          <p className="text-base sm:text-lg text-neutral-700 leading-relaxed font-medium max-w-xl">
            Multi-tenant PostgreSQL workspace, consent-gated campaign dispatch,
            isolated Vapi telephony adapter, atomic webhook ingestion, and
            human-reviewed outcomes.
          </p>
        </div>

        <div className="panel rounded-[28px] p-5 sm:p-8 overflow-hidden">
          <div className="relative h-[280px] sm:h-[340px]">
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              {[
                { d: "M10 46 C 20 46, 20 24, 30 24", c: "#163a78", delay: 0 },
                { d: "M30 24 C 40 24, 40 46, 50 46", c: "#1f8a9a", delay: 0.15 },
                { d: "M50 46 C 60 46, 60 24, 70 24", c: "#163a78", delay: 0.3 },
                { d: "M50 46 C 60 46, 60 68, 70 68", c: "#1f8a9a", delay: 0.35 },
                { d: "M70 24 C 80 24, 80 46, 90 46", c: "#163a78", delay: 0.45 },
                { d: "M70 68 C 80 68, 80 46, 90 46", c: "#1f8a9a", delay: 0.5 },
              ].map((edge) => (
                <motion.path
                  key={edge.d}
                  d={edge.d}
                  fill="none"
                  stroke={edge.c}
                  strokeOpacity="0.32"
                  strokeWidth="0.45"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.1, delay: edge.delay }}
                />
              ))}
            </svg>

            {NODES.map((node, i) => (
              <motion.div
                key={node.id}
                initial={{ opacity: 0, scale: 0.92 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.08 + i * 0.07 }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
              >
                <div className="rounded-2xl border border-slate-200 bg-white/95 px-2.5 sm:px-3.5 py-2 sm:py-2.5 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.45)] min-w-[92px] sm:min-w-[132px] text-center">
                  <div className="mx-auto mb-1.5 h-1.5 w-1.5 rounded-full bg-[#1f8a9a]" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {node.label}
                  </div>
                  <div className="hidden sm:block text-[10px] text-slate-500 mt-0.5 whitespace-nowrap">
                    {node.sub}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: "Control plane (Implemented)",
                body: "Scrypt auth, tenant-scoped PostgreSQL tables, FAQs, CSV contact import/export, and prompt preview.",
              },
              {
                title: "Runtime adapter (Vapi / Mock)",
                body: "Safe mock mode by default; live Vapi mode adds saved assistants, inbound routing, and outbound dispatch.",
              },
              {
                title: "Outcomes & compliance",
                body: "Atomic idempotent webhooks, consent-gated S3 recordings with byte-range streaming, leads, callbacks, and handoffs.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3"
              >
                <div className="text-sm font-semibold text-slate-900 mb-1">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 leading-relaxed">
                  {item.body}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
