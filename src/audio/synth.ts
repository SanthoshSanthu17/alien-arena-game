export type SoundCue = "select" | "reveal" | "tie" | "victory" | "defeat" | "reward" | "powerup";

const notes: Record<SoundCue, { frequencies: number[]; duration: number }> = {
  select: { frequencies: [540, 810], duration: 0.13 },
  reveal: { frequencies: [420, 630], duration: 0.2 },
  tie: { frequencies: [270, 340], duration: 0.25 },
  victory: { frequencies: [520, 660, 880], duration: 0.4 },
  defeat: { frequencies: [300, 220], duration: 0.32 },
  reward: { frequencies: [620, 830, 1040], duration: 0.32 },
  powerup: { frequencies: [220, 330, 440, 660, 880], duration: 0.45 },
};

let sharedContext: AudioContext | null = null;

export function playUiTone(cue: SoundCue, volume: number, enabled: boolean): void {
  if (!enabled || volume <= 0 || typeof window === "undefined") return;
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return;
  sharedContext ??= new AudioContextConstructor();
  const context = sharedContext;
  const sound = notes[cue];
  if (context.state === "suspended") {
    void context.resume().catch((error: unknown) => {
      if (error instanceof Error) console.warn("Web Audio playback could not resume:", error.message);
    });
  }
  const now = context.currentTime;
  for (const [index, frequency] of sound.frequencies.entries()) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + index * 0.035;
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.12, start + sound.duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, (volume / 100) * 0.32), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + sound.duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + sound.duration);
  }
}