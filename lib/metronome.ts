export const MIN_ACCENT_EVERY = 2
export const MAX_ACCENT_EVERY = 16

/** One step per beat. With an accent, it replaces the click on the first of every N beats. */
export function metronomeGrid(accentEvery: number | null): Record<string, number[]> {
  if (accentEvery === null) return { beep: [1] }
  const beats = Array.from({ length: accentEvery }, (_, beat) => beat)
  return {
    accent: beats.map((beat) => (beat === 0 ? 1 : 0)),
    beep: beats.map((beat) => (beat === 0 ? 0 : 1)),
  }
}

/** The typed text as a valid accent interval, or null. */
export function parseAccentEvery(text: string): number | null {
  const value = Number(text)
  return Number.isInteger(value) && value >= MIN_ACCENT_EVERY && value <= MAX_ACCENT_EVERY
    ? value
    : null
}
