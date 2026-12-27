import React from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { FOOTER_COLUMNS } from "@/data/navigation";

export function Footer() {
  return (
    <footer
      id="resources"
      className="border-t border-slate-200/80 pt-16 pb-12 bg-white/50 backdrop-blur-sm"
    >
      <div className="site-shell">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-14 border-b border-slate-200/80">
          <div className="lg:col-span-4 flex flex-col items-start">
            <Link href="/" className="mb-3">
              <Logo size="md" />
            </Link>
            <p className="text-xs text-slate-600 max-w-xs leading-relaxed">
              Multi-tenant AI voice calling workspace for inbound support and
              consented outbound campaigns.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-6">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="text-xs font-semibold text-gray-900 mb-4 tracking-tight">
                  {col.title}
                </h4>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-xs text-gray-600 hover:text-gray-950 transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="lg:col-span-3 flex flex-col items-start">
            <h4 className="text-xs font-semibold text-gray-900 mb-1.5 tracking-tight">
              Safe mock mode by default
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Workspace records persist in PostgreSQL. Live calling requires a
              configured Vapi account and HTTPS webhook endpoint.
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <div>CallAgentix</div>
          <div>Scripted demos are clearly separated from workspace data.</div>
        </div>
      </div>
    </footer>
  );
}
