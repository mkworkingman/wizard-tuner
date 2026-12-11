import { midiToNote } from "./note"

const C4_MIDI = 60
const SEMITONES = 12

export type ChordQuality = "major" | "minor" | "diminished" | "augmented"

/** Every quality the game asks about, in the order of the answer buttons. */
export const CHORD_QUALITIES: readonly ChordQuality[] = [
  "major",
  "minor",
  "diminished",
  "augmented",
]

/** Semitones above the root for each note of a triad. */
const CHORD_INTERVALS: Record<ChordQuality, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
}

export type Chord = { root: number; quality: ChordQuality }

/** MIDI notes of the chord, lowest first. */
export function chordNotes({ root, quality }: Chord): number[] {
  return CHORD_INTERVALS[quality].map((interval) => root + interval)
}

/**
 * A random chord: the root is any note from C4 to B4, the quality differs from `previous`'s.
 * `random` returns 0 up to 1.
 */
export function pickChord(previous: Chord | null, random: () => number = Math.random): Chord {
  const qualities = CHORD_QUALITIES.filter((quality) => quality !== previous?.quality)
  return {
    root: C4_MIDI + Math.floor(random() * SEMITONES),
    quality: qualities[Math.floor(random() * qualities.length)],
  }
}

/** The chord as shown after it is revealed: "G♯ major". */
export function chordAnswerLabel({ root, quality }: Chord): string {
  return `${midiToNote(root).name} ${quality}`
}
