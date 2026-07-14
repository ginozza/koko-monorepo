let cuelumeMod: typeof import("cuelume") | null = null;
let initialized = false;

export async function setupSoundSystem() {
  if (initialized) return;
  initialized = true;
  try {
    cuelumeMod = await import("cuelume");
    cuelumeMod.bind();
    cuelumeMod.setEnabled(true);
  } catch {
    // cuelume is optional — app works fine without it
  }
}

const getAudioCtx = lazyAudioContext();

function lazyAudioContext() {
  let ctx: AudioContext | null = null;
  return (): AudioContext | null => {
    if (!ctx) {
      try { ctx = new AudioContext(); } catch { return null; }
    }
    return ctx;
  };
}

function playNativeTone(frequency: number, duration: number, type: OscillatorType = "sine") {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}

export async function playSound(name: "chime" | "sparkle" | "droplet" | "bloom" | "whisper" | "tick" | "press" | "release" | "toggle" | "success") {
  if (cuelumeMod) {
    cuelumeMod.play(name);
    return;
  }
  try {
    cuelumeMod = await import("cuelume");
    cuelumeMod.play(name);
    return;
  } catch {
    // fallback to native tones
  }
  if (name === "success") { playNativeTone(880, 0.15, "sine"); setTimeout(() => playNativeTone(1100, 0.2, "sine"), 100); }
  else if (name === "tick" || name === "press") playNativeTone(600, 0.05, "square");
  else if (name === "sparkle") { playNativeTone(1200, 0.1, "sine"); setTimeout(() => playNativeTone(1600, 0.15, "sine"), 80); }
  else if (name === "chime") playNativeTone(800, 0.3, "sine");
  else playNativeTone(500, 0.1, "triangle");
}

export function setSoundEnabled(enabled: boolean) {
  cuelumeMod?.setEnabled(enabled);
}
