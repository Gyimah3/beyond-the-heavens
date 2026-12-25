let context: AudioContext | null = null;

interface Note {
  /** Hertz. */
  pitch: number;
  /** Seconds from now. */
  at: number;
  long: number;
  loud?: number;
  shape?: OscillatorType;
  /** Where the pitch slides to. */
  to?: number;
}

const tune = (pitches: number[], step: number, long: number, part: Partial<Note> = {}): Note[] =>
  pitches.map((pitch, index) => ({ pitch, at: index * step, long, ...part }));

/** Made here, so no recording and no license is needed. Wrong sounds funny, never unkind. */
const sounds = {
  start: tune([392, 523, 659], 0.12, 0.35),
  hand: tune([880, 1175], 0.07, 0.18, { shape: "triangle" }),
  tick: [{ pitch: 1050, at: 0, long: 0.06, loud: 0.12, shape: "square" as const }],
  right: [
    ...tune([523, 659, 784, 1047], 0.09, 0.5),
    ...tune([1319, 1568], 0.12, 0.6, { loud: 0.12 }).map((note) => ({
      ...note,
      at: note.at + 0.4,
    })),
  ],
  wrong: [
    { pitch: 311, to: 277, at: 0, long: 0.28, shape: "triangle" as const },
    { pitch: 247, to: 165, at: 0.28, long: 0.55, shape: "triangle" as const },
  ],
  timeUp: tune([587, 587, 392], 0.2, 0.3, { shape: "triangle" }),
  winner: [
    ...tune([523, 523, 523, 698], 0.16, 0.3),
    ...[880, 1047, 698].map((pitch) => ({ pitch, at: 0.72, long: 1.4 })),
    ...tune([1397, 1760, 2093], 0.15, 0.7, { loud: 0.1 }).map((note) => ({
      ...note,
      at: note.at + 0.9,
    })),
  ],
} satisfies Record<string, Note[]>;

export type Sound = keyof typeof sounds;

export function playSound(name: Sound): void {
  try {
    context ??= new AudioContext();
    // A computer that slept may have stopped it.
    if (context.state === "suspended") void context.resume();
    for (const note of sounds[name] as Note[]) playNote(context, note);
  } catch (error) {
    // Some computers have no sound. The quiz goes on without it.
    console.error("Could not play a sound", error);
  }
}

function playNote(audio: AudioContext, note: Note): void {
  const { pitch, to, long, loud = 0.25, shape = "sine" } = note;
  const from = audio.currentTime + note.at;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = shape;
  oscillator.frequency.setValueAtTime(pitch, from);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(to, from + long);
  // It comes and goes softly, because a sudden end clicks.
  volume.gain.setValueAtTime(0.0001, from);
  volume.gain.exponentialRampToValueAtTime(loud, from + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, from + long);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(from);
  oscillator.stop(from + long + 0.02);
}
