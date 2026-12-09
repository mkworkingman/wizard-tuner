const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]
const A4_HZ = 440
const A4_MIDI = 69

export type Note = {
  name: string
  octave: number
  /** Distance from the note's exact pitch, -50..50. Negative is flat. */
  cents: number
}

/** Frequency of a MIDI note number (A4 = 69 = 440 Hz, C4 = 60). */
export function midiToFrequency(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12)
}

/** Name and octave of a MIDI note number, e.g. 60 is C4. */
export function midiToNote(midi: number): Pick<Note, "name" | "octave"> {
  return {
    name: NOTE_NAMES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
  }
}

/** Nearest equal-tempered note (A4 = 440 Hz) to a positive frequency. */
export function frequencyToNote(freq: number): Note {
  const exact = A4_MIDI + 12 * Math.log2(freq / A4_HZ)
  const midi = Math.round(exact)
  return {
    name: NOTE_NAMES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    // `|| 0` turns -0 into 0.
    cents: Math.round((exact - midi) * 100) || 0,
  }
}
