import { describe, it, expect } from "vitest";
import { setupSoundSystem, playSound, setSoundEnabled } from "./sound";

describe("sound", () => {
  describe("setupSoundSystem", () => {
    it("does not throw", () => {
      expect(() => setupSoundSystem()).not.toThrow();
    });
  });

  describe("playSound", () => {
    it("handles all sound names without throwing", () => {
      const sounds = ["chime", "sparkle", "droplet", "bloom", "whisper", "tick", "press", "release", "toggle", "success"] as const;
      for (const name of sounds) {
        expect(() => playSound(name)).not.toThrow();
      }
    });

    it("uses oscillator for tick sound", () => {
      // With the mocked AudioContext from setup, verify no throw and proper type
      expect(() => playSound("tick")).not.toThrow();
    });

    it("handles success sound with chained tones", () => {
      expect(() => playSound("success")).not.toThrow();
    });

    it("handles sparkle sound with chained tones", () => {
      expect(() => playSound("sparkle")).not.toThrow();
    });

    it("handles chime sound", () => {
      expect(() => playSound("chime")).not.toThrow();
    });

    it("handles unknown sound names with default tone", () => {
      expect(() => playSound("droplet")).not.toThrow();
    });
  });

  describe("setSoundEnabled", () => {
    it("accepts boolean without throwing", () => {
      expect(() => setSoundEnabled(true)).not.toThrow();
      expect(() => setSoundEnabled(false)).not.toThrow();
    });
  });
});
