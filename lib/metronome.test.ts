import { describe, expect, it } from "vitest"

import { metronomeGrid, parseAccentEvery } from "./metronome"

describe("metronome", () => {
  it("clicks every beat without an accent", () => {
    expect(metronomeGrid(null)).toEqual({ beep: [1] })
  })

  it("accents the first of every N beats", () => {
    expect(metronomeGrid(3)).toEqual({ accent: [1, 0, 0], beep: [0, 1, 1] })
  })

  it("only accepts whole numbers in range", () => {
    expect(parseAccentEvery("5")).toBe(5)
    for (const bad of ["", "1", "17", "4.5", "x"]) expect(parseAccentEvery(bad)).toBeNull()
  })
})
