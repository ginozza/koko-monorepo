import { useEffect, useRef } from "react";

let cuelumeModule: typeof import("cuelume") | null = null;
let bound = false;

async function loadCuelume() {
  if (cuelumeModule) return cuelumeModule;
  try {
    cuelumeModule = await import("cuelume");
    return cuelumeModule;
  } catch {
    return null;
  }
}

export type SoundName = "chime" | "sparkle" | "droplet" | "bloom" | "whisper" | "tick" | "press" | "release" | "toggle" | "success";

export function useSound() {
  const enabledRef = useRef(true);

  useEffect(() => {
    if (bound) return;
    void loadCuelume().then((mod) => {
      if (!mod) return;
      mod.bind();
      bound = true;
    });
    return () => {
      cuelumeModule = null;
      bound = false;
    };
  }, []);

  const play = async (name: SoundName) => {
    if (!enabledRef.current) return;
    const mod = await loadCuelume();
    if (!mod) return;
    mod.play(name);
  };

  const setEnabled = (enabled: boolean) => {
    enabledRef.current = enabled;
    if (cuelumeModule) cuelumeModule.setEnabled(enabled);
  };

  return { play, setEnabled };
}

export async function playSound(name: SoundName) {
  const mod = await loadCuelume();
  if (!mod) return;
  mod.play(name);
}
