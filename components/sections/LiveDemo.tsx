"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AudioLines,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { StatusBadge } from "@/components/product/DashboardFrame";
import { Atmosphere } from "@/components/ui/atmosphere";
import {
  playConnectBeep,
  playRingBurst,
  speakLine,
  speechSupported,
  stopDemoAudio,
  unlockDemoAudio,
} from "@/lib/demo-audio";

type Phase = "idle" | "ringing" | "pickup" | "talking" | "done";

type ScriptLine = {
  from: "agent" | "customer";
  text: string;
  event?: string;
};

type Scenario = {
  id: string;
  label: string;
  campaign: string;
  agent: string;
  contact: string;
  phone: string;
  langLabel: string;
  ttsLang: string;
  finalStatus: string;
  tools: string;
  lines: ScriptLine[];
};

const SCENARIOS: Scenario[] = [
  {
    id: "sales",
    label: "Outbound Sales (EN → HI)",
    campaign: "Edoply Weekend Visit Drive",
    agent: "Ava · Sales agent",
    contact: "Riya Sharma · Bengaluru",
    phone: "+91 98…",
    langLabel: "EN → HI",
    ttsLang: "en-IN",
    finalStatus: "INTERESTED",
    tools: "review · lead · callback",
    lines: [
      {
        from: "agent",
        text: "Hello, this is Ava, an AI assistant calling for Edoply Homes. Am I speaking with Riya Sharma?",
        event: "status-update → in-progress",
      },
      { from: "customer", text: "Haan, yes, speaking." },
      {
        from: "agent",
        text: "Great — you opted in to hear about Skyline Residences 3BHKs. Is now a good time for a quick chat?",
      },
      {
        from: "customer",
        text: "Yes, I saw it online. Are any 3BHKs still left?",
      },
      {
        from: "agent",
        text: "Two units are open on the 12th and 14th floor. Would you like our team to confirm a Saturday 11 AM visit?",
      },
      {
        from: "customer",
        text: "Saturday theek hai. Please have someone call me if the time changes.",
      },
      {
        from: "agent",
        text: "Absolutely. I will note your preference for a human advisor to confirm and follow up. Thank you, Riya!",
        event: "end-of-call-report → ready for review",
      },
    ],
  },
  {
    id: "support",
    label: "Inbound Support (EN)",
    campaign: "Inbound Support Line",
    agent: "Kabir · Support agent",
    contact: "Priya Nair · Mumbai",
    phone: "+91 99…",
    langLabel: "EN",
    ttsLang: "en-IN",
    finalStatus: "RESOLVED",
    tools: "faq · summary · review",
    lines: [
      {
        from: "agent",
        text: "Hello, I'm Kabir, an AI support assistant for CallAgentix. How can I help you today?",
        event: "status-update → in-progress",
      },
      {
        from: "customer",
        text: "What are your support hours, and can I export my call logs?",
      },
      {
        from: "agent",
        text: "Our team handles live escalations Monday to Friday, 9 AM to 6 PM IST. You can export calls, leads, and contacts to CSV anytime from the workspace.",
      },
      {
        from: "customer",
        text: "Got it, and are calls recorded by default?",
      },
      {
        from: "agent",
        text: "No — recording is off by default and only enabled with an explicit consent plan and private S3 storage.",
        event: "end-of-call-report → ready for review",
      },
    ],
  },
  {
    id: "optout",
    label: "Opt-Out Compliance (EN)",
    campaign: "Consent Guardrail Check",
    agent: "Ava · Sales agent",
    contact: "Arjun Mehta · Delhi",
    phone: "+91 97…",
    langLabel: "EN",
    ttsLang: "en-IN",
    finalStatus: "OPT_OUT",
    tools: "opt-out · suppression",
    lines: [
      {
        from: "agent",
        text: "Hello, this is Ava, an AI assistant. You submitted a callback request earlier — is now a good time?",
        event: "status-update → in-progress",
      },
      {
        from: "customer",
        text: "Actually please stop calling this number, I am no longer interested.",
      },
      {
        from: "agent",
        text: "Understood, I apologize for the interruption and will end this call right now. Have a good day.",
        event: "review → opt_out blocks future dispatch",
      },
    ],
  },
];

const RING_MS = 2000;
const PICKUP_MS = 850;
const LINE_MS = 2200;

export function LiveDemo() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<Phase>("ringing");
  const [visibleCount, setVisibleCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const hasSpeech = useSyncExternalStore(
    () => () => {},
    () => speechSupported(),
    () => false,
  );
  const [events, setEvents] = useState<string[]>([
    "Script ready — press Play to simulate webhook events.",
  ]);

  const scenario =
    SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>("ringing");
  const visibleCountRef = useRef(0);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      stopDemoAudio();
    };
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    visibleCountRef.current = visibleCount;
  }, [visibleCount]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [visibleCount, phase]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setElapsedMs((prev) => prev + 100);
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  const clearPendingTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const pushEvent = useCallback((text: string) => {
    setEvents((prev) => [...prev.slice(-4), text]);
  }, []);

  const wait = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      const id = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter((t) => t !== id);
        resolve();
      }, ms);
      timersRef.current.push(id);
    });
  }, []);

  useEffect(() => {
    if (!playing) return;

    const runId = ++runIdRef.current;
    let cancelled = false;
    const active = () => !cancelled && runIdRef.current === runId;

    const run = async () => {
      const startPhase = phaseRef.current;
      let startLine = visibleCountRef.current;

      if (startPhase === "done" || startPhase === "idle") {
        setElapsedMs(0);
        setVisibleCount(0);
        visibleCountRef.current = 0;
        setPhase("ringing");
        phaseRef.current = "ringing";
        setEvents(["status-update → queued", "status-update → ringing"]);
        startLine = 0;
      }

      const ctx = soundOn ? await unlockDemoAudio() : null;
      if (!active()) return;

      if (phaseRef.current === "ringing") {
        if (startLine === 0) {
          pushEvent("status-update → ringing");
        }
        if (ctx && soundOn) {
          playRingBurst(ctx);
          await wait(1000);
          if (!active()) return;
          playRingBurst(ctx);
          await wait(Math.max(0, RING_MS - 1000));
        } else {
          await wait(RING_MS);
        }
        if (!active()) return;
        setPhase("pickup");
        phaseRef.current = "pickup";
      }

      if (phaseRef.current === "pickup") {
        pushEvent("status-update → answered");
        if (ctx && soundOn) playConnectBeep(ctx);
        await wait(PICKUP_MS);
        if (!active()) return;
        setPhase("talking");
        phaseRef.current = "talking";
      }

      for (let i = startLine; i < scenario.lines.length; i++) {
        if (!active()) return;
        const line = scenario.lines[i];
        setVisibleCount(i + 1);
        visibleCountRef.current = i + 1;
        if (line.event) pushEvent(line.event);

        if (voiceOn && speechSupported()) {
          await speakLine(line.text, line.from, scenario.ttsLang);
          if (!active()) return;
          await wait(350);
        } else {
          await wait(LINE_MS);
        }
      }

      if (!active()) return;
      setPhase("done");
      phaseRef.current = "done";
      pushEvent(`review ready → ${scenario.finalStatus}`);
      setPlaying(false);
    };

    void run();

    return () => {
      cancelled = true;
      clearPendingTimers();
      stopDemoAudio();
    };
  }, [
    playing,
    soundOn,
    voiceOn,
    scenario,
    wait,
    pushEvent,
    clearPendingTimers,
  ]);

  const handleReset = useCallback(
    (nextScenarioId?: string) => {
      runIdRef.current += 1;
      clearPendingTimers();
      stopDemoAudio();
      setPlaying(false);
      if (nextScenarioId) setScenarioId(nextScenarioId);
      setPhase("ringing");
      phaseRef.current = "ringing";
      setVisibleCount(0);
      visibleCountRef.current = 0;
      setElapsedMs(0);
      setEvents(["Script ready — press Play to simulate webhook events."]);
    },
    [clearPendingTimers],
  );

  const togglePlay = () => {
    if (playing) {
      runIdRef.current += 1;
      clearPendingTimers();
      stopDemoAudio();
      setPlaying(false);
      return;
    }
    setPlaying(true);
  };

  const statusLabel =
    phase === "ringing"
      ? "RINGING"
      : phase === "pickup"
        ? "CONNECTED"
        : phase === "done"
          ? scenario.finalStatus
          : "AI_ACTIVE";

  const seconds = Math.min(Math.floor(elapsedMs / 1000), 99);
  const progress = Math.min(
    100,
    ((visibleCount + (phase === "done" ? 1 : 0)) / (scenario.lines.length + 1)) *
      100,
  );

  return (
    <section
      id="demo"
      className="relative py-16 md:py-24 border-t border-slate-200/70"
    >
      <Atmosphere variant="dense" />
      <div className="site-shell relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="mb-6 md:mb-8 max-w-3xl"
        >
          <p className="section-label mb-3">Scripted call demonstration</p>
          <h2 className="headline text-3xl sm:text-4xl lg:text-[2.75rem] mb-4 leading-[1.15] tracking-[-0.02em]">
            From RINGING to reviewed outcome.
          </h2>
          <p className="text-base sm:text-lg text-neutral-700 leading-relaxed font-medium">
            Pick a scenario and press Play. Tones use Web Audio API; toggle
            Voice narration to hear the script read aloud via browser speech
            synthesis. No real call, lead, or DB record is created here.
          </p>
        </motion.div>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          {SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleReset(item.id)}
              aria-pressed={item.id === scenario.id}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                item.id === scenario.id
                  ? "bg-[#050505] text-white"
                  : "bg-white/90 text-slate-700 border border-slate-200 hover:border-slate-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          {["RINGING", "CONNECTED", "AI_ACTIVE", scenario.finalStatus].map(
            (s) => (
              <StatusBadge
                key={s}
                tone={
                  s === statusLabel
                    ? s === "OPT_OUT"
                      ? "warning"
                      : "success"
                    : "outline"
                }
              >
                {s}
              </StatusBadge>
            ),
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
        >
          <div className="rounded-2xl border border-slate-200 bg-[#0f172a] overflow-hidden shadow-[0_24px_60px_-24px_rgba(15,23,42,0.55)]">
            <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[450px]">
              <div className="p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400 mb-2">
                  {scenario.campaign}
                </p>
                <h3 className="text-white text-lg font-semibold mb-1">
                  {scenario.agent}
                </h3>
                <p className="text-xs text-slate-400 mb-5">
                  Contact: {scenario.contact}
                </p>

                <div className="space-y-2 text-xs text-slate-300 mb-5">
                  <div className="flex justify-between border border-white/10 rounded-lg px-3 py-2">
                    <span>Status</span>
                    <span className="text-emerald-400 font-medium">
                      {statusLabel}
                    </span>
                  </div>
                  <div className="flex justify-between border border-white/10 rounded-lg px-3 py-2">
                    <span>Actions</span>
                    <span className="text-white text-right">
                      {scenario.tools}
                    </span>
                  </div>
                  <div className="flex justify-between border border-white/10 rounded-lg px-3 py-2">
                    <span>Languages</span>
                    <span className="text-white">{scenario.langLabel}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/25 p-3 mb-auto">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
                    Simulated event log
                  </div>
                  <ul className="space-y-1 font-mono text-[11px] text-slate-300">
                    {events.map((ev, i) => (
                      <li key={`${i}-${ev}`} className="truncate">
                        <span className="text-emerald-400 mr-1.5">›</span>
                        {ev}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="flex items-center gap-3 text-white/80">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={playing ? "Pause demo" : "Play demo"}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-950 hover:bg-slate-200 transition-colors shrink-0"
                    >
                      {playing ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReset()}
                      aria-label="Restart demo"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-slate-300 hover:text-white hover:border-white/35 transition-colors shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full transition-[width] duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span className="text-[11px] tabular-nums font-mono">
                      0:{String(seconds).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSoundOn((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                        soundOn
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "border-white/15 text-slate-400 hover:text-white"
                      }`}
                    >
                      {soundOn ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      Ring tones {soundOn ? "on" : "off"}
                    </button>
                    {hasSpeech && (
                      <button
                        type="button"
                        onClick={() => setVoiceOn((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                          voiceOn
                            ? "border-sky-400/40 bg-sky-500/15 text-sky-300"
                            : "border-white/15 text-slate-400 hover:text-white"
                        }`}
                      >
                        <AudioLines className="w-3.5 h-3.5" />
                        Voice narration {voiceOn ? "on" : "off"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-7 flex items-center justify-center bg-[#111827]">
                <div className="w-full max-w-[270px] rounded-[34px] bg-black border border-white/15 p-3">
                  <div className="mx-auto mb-3 h-5 w-20 rounded-full bg-zinc-900" />
                  <div className="rounded-[24px] bg-zinc-900 h-[340px] px-4 py-4 flex flex-col overflow-hidden">
                    <AnimatePresence mode="wait">
                      {phase === "ringing" || phase === "pickup" ? (
                        <motion.div
                          key={phase}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="flex-1 flex flex-col items-center justify-center text-center"
                        >
                          <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-400 mb-2">
                            {phase === "ringing"
                              ? playing
                                ? "Playback: ringing"
                                : "Paused: press play"
                              : "Playback: connecting"}
                          </p>
                          <p className="text-white text-lg font-semibold mb-1">
                            {scenario.contact.split(" · ")[0]}
                          </p>
                          <p className="text-zinc-500 text-xs mb-8">
                            {scenario.phone}
                          </p>
                          <div className="flex items-center gap-8">
                            <div className="flex flex-col items-center gap-2">
                              <div className="h-12 w-12 rounded-full bg-red-500/90 text-white flex items-center justify-center">
                                <PhoneOff className="w-5 h-5" />
                              </div>
                              <span className="text-[10px] text-zinc-500">
                                Decline
                              </span>
                            </div>
                            <motion.div
                              animate={
                                playing && phase === "ringing"
                                  ? { scale: [1, 1.1, 1] }
                                  : { scale: 1 }
                              }
                              transition={{ duration: 0.9, repeat: Infinity }}
                              className="flex flex-col items-center gap-2"
                            >
                              <div className="h-12 w-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.45)]">
                                <Phone className="w-5 h-5" />
                              </div>
                              <span className="text-[10px] text-zinc-500">
                                {phase === "pickup" ? "Answered" : "Accept"}
                              </span>
                            </motion.div>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="talking"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex-1 flex flex-col min-h-0"
                        >
                          <div className="mb-3 shrink-0 border-b border-white/10 pb-2">
                            <p className="text-white text-sm font-semibold">
                              {scenario.contact.split(" · ")[0]}
                            </p>
                            <p className="text-[10px] text-emerald-400">
                              {phase === "done"
                                ? `Script complete · ${scenario.finalStatus}`
                                : playing
                                  ? "Scripted playback active"
                                  : "Paused"}
                            </p>
                          </div>
                          <div
                            ref={chatRef}
                            className="flex-1 space-y-2.5 overflow-y-auto pr-1 scroll-smooth"
                          >
                            {scenario.lines
                              .slice(0, visibleCount)
                              .map((line, i) => (
                                <motion.div
                                  key={`${scenario.id}-${i}`}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className={`max-w-[94%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed ${
                                    line.from === "customer"
                                      ? "ml-auto bg-white text-slate-900"
                                      : "mr-auto bg-zinc-800 text-zinc-100 border border-white/10"
                                  } ${
                                    i === visibleCount - 1
                                      ? "ring-1 ring-emerald-400/50"
                                      : ""
                                  }`}
                                >
                                  {line.text}
                                </motion.div>
                              ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
