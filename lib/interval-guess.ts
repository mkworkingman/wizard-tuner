import { midiToNote } from "./note"

const C4_MIDI = 60
const SEMITONES = 12

export type IntervalMode = "up" | "down" | "harmonic"

/** Every way the game can play an interval, in the order of the mode options. */
export const INTERVAL_MODES: readonly IntervalMode[] = ["up", "down", "harmonic"]

/** Every interval the game asks about, from a minor 2nd to an octave; the index plus one is its size in semitones. */
export const INTERVAL_NAMES = [
  "Minor 2nd",
  "Major 2nd",
  "Minor 3rd",
  "Major 3rd",
  "Perfect 4th",
  "Tritone",
  "Perfect 5th",
  "Minor 6th",
  "Major 6th",
  "Minor 7th",
  "Major 7th",
  "Octave",
] as const

export type IntervalName = (typeof INTERVAL_NAMES)[number]

export type IntervalScale = "major" | "minor" | "majorPentatonic" | "minorPentatonic" | "chromatic"

/** The sizes (in semitones) asked about in each scale: from its root up to each of its notes and the octave. */
export const SCALE_SEMITONES: Record<IntervalScale, readonly number[]> = {
  major: [2, 4, 5, 7, 9, 11, 12],
  minor: [2, 3, 5, 7, 8, 10, 12],
  majorPentatonic: [2, 4, 7, 9, 12],
  minorPentatonic: [3, 5, 7, 10, 12],
  chromatic: INTERVAL_NAMES.map((_, i) => i + 1),
}

export type Interval = {
  /** The lower of the two notes (MIDI). */
  root: number
  /** Size in semitones, 1..12. */
  semitones: number
}

export function intervalName(semitones: number): IntervalName {
  return INTERVAL_NAMES[semitones - 1]
}

/**
 * The two notes in the order they sound. Harmonic returns them lowest first;
 * the caller plays both at once.
 */
export function intervalNotes({ root, semitones }: Interval, mode: IntervalMode): [number, number] {
  const top = root + semitones
  return mode === "down" ? [top, root] : [root, top]
}

/**
 * A random interval: the lower note is any note from C4 to B4, the size is one of `scale`'s and
 * differs from `previous`'s. `random` returns 0 up to 1.
 */
export function pickInterval(
  previous: Interval | null,
  random: () => number = Math.random,
  scale: IntervalScale = "chromatic",
): Interval {
  const sizes = SCALE_SEMITONES[scale].filter((s) => s !== previous?.semitones)
  return {
    root: C4_MIDI + Math.floor(random() * SEMITONES),
    semitones: sizes[Math.floor(random() * sizes.length)],
  }
}

/** The interval as shown after it is revealed: "Major 3rd, C4 to E4". */
export function intervalAnswerLabel({ root, semitones }: Interval): string {
  const note = (midi: number) => {
    const { name, octave } = midiToNote(midi)
    return `${name}${String(octave)}`
  }
  return `${intervalName(semitones)}, ${note(root)} to ${note(root + semitones)}`
}
