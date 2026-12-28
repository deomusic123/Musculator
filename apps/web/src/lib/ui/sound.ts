/* iOS solo deja sonar audio que se habilito con un toque: unlockSound va en "Empezar" y en cada serie. */

let context: AudioContext | null = null;

export function unlockSound() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume();
  } catch {
    context = null;
  }
}

/** Tres tonos cortos que suben: fin del descanso. */
export function playRestOver() {
  if (!context || context.state !== "running") return;
  const start = context.currentTime;
  [660, 660, 990].forEach((frequency, index) => {
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    const at = start + index * 0.22;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.22);
  });
}
