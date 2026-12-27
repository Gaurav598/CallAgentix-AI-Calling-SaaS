"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { NAV_LINKS } from "@/data/navigation";
import { Menu, X } from "lucide-react";

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeHref, setActiveHref] = useState("#product");

  useEffect(() => {
    const sections = NAV_LINKS.map((link) =>
      document.getElementById(link.href.slice(1)),
    ).filter((el): el is HTMLElement => Boolean(el));

    if (!sections.length || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveHref(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <header className="fixed top-0 inset-x-0 z-40 py-4 pointer-events-none">
      <div className="site-shell relative flex items-center justify-between pointer-events-auto">
        <Link href="/" className="relative z-10 shrink-0">
          <Logo size="md" />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 backdrop-blur-md p-1.5 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.25)]"
        >
          {NAV_LINKS.map((link) => {
            const active = activeHref === link.href;
            return (
              <Link
                key={link.label}
                href={link.href}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors ${
                  active
                    ? "bg-slate-950 text-white"
                    : "text-slate-600 hover:text-slate-950 hover:bg-slate-100/80"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((v) => !v)}
          className="md:hidden relative z-10 rounded-full border border-slate-200 bg-white/90 p-2 text-slate-800 shadow-sm backdrop-blur-md"
          aria-label="Toggle navigation"
          aria-expanded={isMobileMenuOpen}
        >
          {isMobileMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>

        <Link
          href="/workspace"
          className="hidden md:inline-flex items-center rounded-full bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition-colors shadow-sm"
        >
          Open workspace
        </Link>
      </div>

      {isMobileMenuOpen && (
        <div className="md:hidden site-shell mt-3 pointer-events-auto">
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_16px_40px_-20px_rgba(15,23,42,0.3)] backdrop-blur-md"
          >
            <Link
              href="/workspace"
              onClick={() => setIsMobileMenuOpen(false)}
              className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Open workspace
            </Link>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    activeHref === link.href
                      ? "bg-slate-100 text-slate-950"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
