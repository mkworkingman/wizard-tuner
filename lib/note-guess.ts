import { midiToNote } from "./note"

const C4_MIDI = 60
const SEMITONES = 12
const FLAT_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"]
const LETTER_PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Notes the game picks from: one octave, C4 up to B4. */
export const GUESS_NOTES = Array.from({ length: SEMITONES }, (_, i) => C4_MIDI + i)

const BLACK_KEYS = new Set([1, 3, 6, 8, 10])

/** True for C♯/D♭, D♯/E♭, F♯/G♭, G♯/A♭ and A♯/B♭. */
export function isBlackKey(midi: number): boolean {
  return BLACK_KEYS.has(midi % SEMITONES)
}

/**
 * A random note from the range that differs from `previous`; only white keys when `whiteKeysOnly`.
 * `random` returns 0 up to 1.
 */
export function pickNote(
  previous: number | null,
  random: () => number = Math.random,
  whiteKeysOnly = false,
): number {
  const choices = GUESS_NOTES.filter(
    (midi) => midi !== previous && !(whiteKeysOnly && isBlackKey(midi)),
  )
  return choices[Math.floor(random() * choices.length)]
}

/**
 * Reads a note name such as "C", "f#", "Db", "A♭" or "bb" (B flat) as a pitch class (0 is C, 11 is B),
 * so C♯ and D♭ give the same number. Returns null when it isn't a note name.
 */
export function parseNoteName(text: string): number | null {
  const match = /^([A-Ga-g])([#♯b♭]?)$/.exec(text.trim())
  if (!match) return null
  const base = LETTER_PITCH_CLASS[match[1].toUpperCase()]
  const accidental = match[2] === "" ? 0 : match[2] === "#" || match[2] === "♯" ? 1 : -1
  return (base + accidental + SEMITONES) % SEMITONES
}

/** True when `text` names the note `midi`, in any octave and either spelling. */
export function isCorrectGuess(text: string, midi: number): boolean {
  return parseNoteName(text) === midi % SEMITONES
}

/** The note as shown after a right answer: "G4", or "G♯4 / A♭4" for a black key. */
export function noteAnswerLabel(midi: number): string {
  const { name, octave } = midiToNote(midi)
  const flat = FLAT_NAMES[midi % SEMITONES]
  return name === flat
    ? `${name}${String(octave)}`
    : `${name}${String(octave)} / ${flat}${String(octave)}`
}
