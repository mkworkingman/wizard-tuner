import { describe, expect, it } from "vitest"

import { parseBeatPattern } from "./beat-pattern"

const template = { kick: [1, 0], snare: [0, 1] }
const parse = (data: unknown) => parseBeatPattern(JSON.stringify(data), template, 40, 240)

describe("parseBeatPattern", () => {
  it("returns a saved pattern", () => {
    const saved = { bpm: 90, grid: { kick: [0, 0], snare: [1, 1] } }
    expect(parse(saved)).toEqual(saved)
  })

  it("falls back row by row and drops unknown instruments", () => {
    expect(parse({ bpm: 90, grid: { kick: [1], snare: [1, 1], cowbell: [1, 1] } })).toEqual({
      bpm: 90,
      grid: { kick: [1, 0], snare: [1, 1] },
    })
  })

  it("rejects nothing, broken JSON and a bad bpm", () => {
    expect(parseBeatPattern(null, template, 40, 240)).toBeNull()
    expect(parseBeatPattern("{", template, 40, 240)).toBeNull()
    expect(parse({ bpm: 9000, grid: {} })).toBeNull()
    expect(parse({ bpm: 90 })).toBeNull()
  })
})
