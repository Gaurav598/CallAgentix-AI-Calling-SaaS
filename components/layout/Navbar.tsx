"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { NAV_LINKS } from "@/data/navigation";
import { Menu, X } from "lucide-react";

interface NavbarProps {
  onOpenAuthModal?: () => void;
  onOpenDemoModal?: () => void;
}

export function Navbar(_props: NavbarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="fixed top-0 inset-x-0 z-40 py-5 pointer-events-none">
      <div className="site-shell relative flex items-center justify-between pointer-events-auto">
        <Link href="/" className="relative z-10 shrink-0">
          <Logo size="md" />
        </Link>

        <nav className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-slate-200/80 bg-white/70 backdrop-blur-md p-1.5 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.25)]">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 rounded-full transition-colors hover:bg-slate-100/80"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((v) => !v)}
          className="md:hidden relative z-10 p-1 text-slate-700"
          aria-label="Toggle navigation"
        >
          {isMobileMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>

        <Link
          href="/workspace"
          className="hidden md:inline-flex rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
        >
          Open workspace
        </Link>
      </div>

      {isMobileMenuOpen && (
        <div className="md:hidden site-shell mt-3 pointer-events-auto">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_16px_40px_-20px_rgba(15,23,42,0.3)] backdrop-blur-md">
            <Link
              href="/workspace"
              onClick={() => setIsMobileMenuOpen(false)}
              className="text-sm font-semibold text-slate-900"
            >
              Open workspace
            </Link>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-sm font-medium text-slate-700 hover:text-slate-950"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
