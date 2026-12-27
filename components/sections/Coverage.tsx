"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock3,
  Languages,
  Pause,
  PhoneIncoming,
  Play,
  SunMoon,
} from "lucide-react";
import { Atmosphere } from "@/components/ui/atmosphere";

const LANGUAGES = [
  {
    id: "en",
    label: "English",
    agent: "Ava · Support",
    lines: [
      {
        from: "customer",
        text: "Hi, my site visit got cancelled. Can you reschedule?",
      },
      {
        from: "agent",
        text: "Of course. Sunday 11 AM at Skyline Residences is open — shall I log that request for our team?",
      },
      {
        from: "customer",
        text: "Yes please — and have someone share the location pin.",
      },
      {
        from: "agent",
        text: "Noted! I've flagged the callback for human confirmation right away.",
      },
    ],
  },
  {
    id: "hi",
    label: "Hindi",
    agent: "Ava · Support",
    lines: [
      {
        from: "customer",
        text: "Namaste, mera site visit cancel ho gaya. Reschedule kar sakte ho?",
      },
      {
        from: "agent",
        text: "Bilkul. Sunday 11 AM Skyline Residences ka slot note kar leti hoon — team confirm karegi, theek hai?",
      },
      {
        from: "customer",
        text: "Haan please, aur location details bhi bhej dena.",
      },
      {
        from: "agent",
        text: "Note ho gaya! Team confirm karke location share kar degi.",
      },
    ],
  },
  {
    id: "ta",
    label: "Tamil",
    agent: "Kabir · Support",
    lines: [
      {
        from: "customer",
        text: "Vanakkam, en site visit cancel aagiruchu. Reschedule panna mudiyuma?",
      },
      {
        from: "agent",
        text: "Sure. Sunday 11 AM Skyline Residences slot ah note pannikiren — confirm pannattuma?",
      },
      {
        from: "customer",
        text: "Aama please, location details anupunga.",
      },
      {
        from: "agent",
        text: "Note pannitten. Enga team confirm panni location anupuvaanga.",
      },
    ],
  },
  {
    id: "te",
    label: "Telugu",
    agent: "Kabir · Support",
    lines: [
      {
        from: "customer",
        text: "Namaskaram, naa site visit cancel ayyindi. Reschedule cheyavacha?",
      },
      {
        from: "agent",
        text: "Avunu. Sunday 11 AM Skyline Residences slot note chesthunna — confirm cheyyana?",
      },
      {
        from: "customer",
        text: "Please, location details kuda pampandi.",
      },
      {
        from: "agent",
        text: "Note ayyindi. Team confirm chesi location pampistaru.",
      },
    ],
  },
  {
    id: "kn",
    label: "Kannada",
    agent: "Ava · Support",
    lines: [
      {
        from: "customer",
        text: "Namaskara, nanna site visit cancel aagide. Reschedule madbahuda?",
      },
      {
        from: "agent",
        text: "Sure. Sunday 11 AM Skyline Residences slot note madkoltini — confirm madona?",
      },
      {
        from: "customer",
        text: "Please, location details kuda kalusi.",
      },
      {
        from: "agent",
        text: "Note aaytu. Namma team confirm madi location kalistare.",
      },
    ],
  },
];

function formatKolkata(now: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
}

function kolkataHour(now: Date) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).formatToParts(now);
  return Number(parts.find((p) => p.type === "hour")?.value ?? 0);
}

export function Coverage() {
  const [langId, setLangId] = useState(LANGUAGES[0].id);
  const [autoRotate, setAutoRotate] = useState(true);
  const [now, setNow] = useState<Date | null>(null);

  const lang = LANGUAGES.find((l) => l.id === langId) ?? LANGUAGES[0];
  const hour = now ? kolkataHour(now) : 12;
  const isNight = now ? hour < 7 || hour >= 21 : false;

  // Defer clock reads until after mount to prevent SSR/client hydration mismatch
  useEffect(() => {
    const update = () => setNow(new Date());
    const init = window.setTimeout(update, 0);
    const id = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!autoRotate) return;
    const id = window.setInterval(() => {
      setLangId((prev) => {
        const idx = LANGUAGES.findIndex((l) => l.id === prev);
        return LANGUAGES[(idx + 1) % LANGUAGES.length].id;
      });
    }, 7000);
    return () => window.clearInterval(id);
  }, [autoRotate]);

  const handleSelectLang = (id: string) => {
    setLangId(id);
    setAutoRotate(false);
  };

  return (
    <section
      id="coverage"
      className="relative py-16 md:py-24 border-t border-slate-200/70 overflow-hidden"
    >
      <Atmosphere variant="dense" />
      <div className="site-shell relative z-10">
        <div className="max-w-3xl mb-10">
          <p className="section-label mb-3">Language scenarios</p>
          <h2 className="headline text-3xl sm:text-4xl lg:text-[2.75rem] mb-4 leading-[1.15] tracking-[-0.02em]">
            Preview multilingual support.
          </h2>
          <p className="text-base sm:text-lg text-neutral-700 leading-relaxed font-medium max-w-2xl">
            Explore scripted examples across five Indian languages and a live
            Asia/Kolkata day/night coverage preview. Clicking any language
            pauses auto-cycling.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Scripted language preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-700 hover:text-slate-950"
              >
                {autoRotate ? (
                  <>
                    <Pause className="w-3 h-3" /> Auto-cycle
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" /> Resume cycle
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-6">
              {LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectLang(item.id)}
                  aria-pressed={item.id === lang.id}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors ${
                    item.id === lang.id
                      ? "bg-[#050505] text-white"
                      : "bg-white/80 text-slate-600 border border-slate-200 hover:text-slate-950"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-white/80 backdrop-blur-sm p-5 sm:p-6 min-h-[280px]">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-1">
                    Inbound support (scripted)
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {lang.agent}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {lang.label}
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={lang.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-2.5"
                >
                  {lang.lines.map((line, i) => (
                    <div
                      key={`${lang.id}-${i}`}
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        line.from === "customer"
                          ? "ml-auto bg-[#050505] text-white"
                          : "mr-auto bg-slate-100 text-slate-800"
                      }`}
                    >
                      {line.text}
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-2 mb-1">
              <SunMoon className="w-4 h-4 text-slate-700" />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                24/7 support concept
              </span>
            </div>

            <div
              className={`rounded-[24px] border p-5 sm:p-6 transition-colors ${
                isNight
                  ? "border-slate-800 bg-[#0f172a] text-white"
                  : "border-slate-200 bg-white/80 text-slate-900"
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-6">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-1">
                    Asia/Kolkata
                  </p>
                  <p
                    suppressHydrationWarning
                    className="headline text-3xl sm:text-4xl tabular-nums tracking-tight min-h-[2.5rem]"
                  >
                    {now ? formatKolkata(now) : "--:--:--"}
                  </p>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    isNight
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Illustrative status
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <PhoneIncoming
                    className={`w-4 h-4 shrink-0 ${isNight ? "text-slate-300" : "text-slate-600"}`}
                  />
                  <span
                    className={isNight ? "text-slate-200" : "text-slate-700"}
                  >
                    Inbound line routing via Vapi
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock3
                    className={`w-4 h-4 shrink-0 ${isNight ? "text-slate-300" : "text-slate-600"}`}
                  />
                  <span
                    className={isNight ? "text-slate-200" : "text-slate-700"}
                  >
                    {isNight
                      ? "Night coverage · same assistant version"
                      : "Daytime coverage · outbound window enforced"}
                  </span>
                </div>
              </div>

              <div
                className={`mt-6 pt-4 border-t text-xs leading-relaxed ${
                  isNight
                    ? "border-white/10 text-slate-400"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                Day and night states illustrate a continuous support design; live
                inbound calls require a connected Vapi number.
              </div>
            </div>

            <p className="text-sm text-neutral-700 font-medium leading-relaxed">
              Outbound campaigns automatically respect configured local weekday
              calling windows inside{" "}
              <span className="font-semibold text-slate-950">/workspace</span>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
