import { describe, expect, it } from "vitest"

import { frequencyToNote } from "./note"

describe("frequencyToNote", () => {
  it.each([
    [440, "A", 4],
    [82.41, "E", 2],
    [261.63, "C", 4],
    [246.94, "B", 3],
    [30.87, "B", 0],
  ])("names %s Hz", (freq, name, octave) => {
    expect(frequencyToNote(freq)).toEqual({ name, octave, cents: 0 })
  })

  it("reports cents flat and sharp of the nearest note", () => {
    expect(frequencyToNote(435)).toMatchObject({ name: "A", cents: -20 })
    expect(frequencyToNote(445)).toMatchObject({ name: "A", cents: 20 })
  })
})
