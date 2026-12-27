"use client";

let sharedCtx: AudioContext | null = null;
const activeNodes = new Set<OscillatorNode>();

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!sharedCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

export async function unlockDemoAudio() {
  const ctx = getCtx();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx;
}

export function stopDemoAudio() {
  for (const osc of activeNodes) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Oscillator already ended
    }
  }
  activeNodes.clear();
  stopSpeech();
}

function tone(
  ctx: AudioContext,
  freqs: number[],
  start: number,
  duration: number,
  volume = 0.08,
) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.setValueAtTime(volume, Math.max(start + 0.02, start + duration - 0.04));
  gain.gain.linearRampToValueAtTime(0, start + duration);
  gain.connect(ctx.destination);

  freqs.forEach((freq) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(gain);
    activeNodes.add(osc);
    osc.onended = () => {
      activeNodes.delete(osc);
      osc.disconnect();
    };
    osc.start(start);
    osc.stop(start + duration);
  });
}

export function playRingBurst(ctx: AudioContext) {
  const t = ctx.currentTime;
  tone(ctx, [440, 480], t, 0.38, 0.06);
  tone(ctx, [440, 480], t + 0.48, 0.38, 0.06);
}

export function playConnectBeep(ctx: AudioContext) {
  const t = ctx.currentTime;
  tone(ctx, [880], t, 0.12, 0.05);
  tone(ctx, [1175], t + 0.12, 0.16, 0.045);
}

export function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeech() {
  if (speechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser quirks
    }
  }
}

export function speakLine(
  text: string,
  role: "agent" | "customer",
  lang = "en-IN",
): Promise<void> {
  return new Promise((resolve) => {
    if (!speechSupported()) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = role === "agent" ? 1.02 : 0.96;
      utterance.pitch = role === "agent" ? 1.08 : 0.92;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}
