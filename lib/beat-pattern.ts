type Pattern = { grid: Record<string, number[]>; bpm: number }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

/**
 * Reads a saved beat pattern. `template` decides the instruments and row lengths: a missing or
 * malformed row falls back to the template's. Returns null when there is nothing usable.
 */
export function parseBeatPattern(
  raw: string | null,
  template: Pattern["grid"],
  minBpm: number,
  maxBpm: number,
): Pattern | null {
  let data: unknown
  try {
    data = JSON.parse(raw ?? "null")
  } catch {
    return null
  }
  if (!isRecord(data) || !isRecord(data.grid)) return null
  const { grid, bpm } = data
  if (typeof bpm !== "number" || !Number.isInteger(bpm) || bpm < minBpm || bpm > maxBpm) return null

  return {
    bpm,
    grid: Object.fromEntries(
      Object.entries(template).map(([instrument, fallback]) => {
        const row = grid[instrument]
        const isValid =
          Array.isArray(row) &&
          row.length === fallback.length &&
          row.every((hit) => hit === 0 || hit === 1)
        return [instrument, isValid ? (row as number[]) : fallback]
      }),
    ),
  }
}
