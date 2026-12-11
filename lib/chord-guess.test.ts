import { describe, expect, it } from "vitest"

import { CHORD_QUALITIES, chordAnswerLabel, chordNotes, pickChord } from "./chord-guess"

describe("chordNotes", () => {
  it.each([
    ["major", [60, 64, 67]],
    ["minor", [60, 63, 67]],
    ["diminished", [60, 63, 66]],
    ["augmented", [60, 64, 68]],
  ] as const)("builds a %s triad on C4", (quality, notes) => {
    expect(chordNotes({ root: 60, quality })).toEqual(notes)
  })
})

describe("pickChord", () => {
  it("never repeats the previous quality", () => {
    for (const quality of CHORD_QUALITIES) {
      for (const r of [0, 0.34, 0.67, 0.99]) {
        expect(pickChord({ root: 60, quality }, () => r).quality).not.toBe(quality)
      }
    }
  })

  it("keeps the root within C4 to B4", () => {
    expect(pickChord(null, () => 0).root).toBe(60)
    expect(pickChord(null, () => 0.999).root).toBe(71)
  })

  it("can pick every quality when there is no previous chord", () => {
    const picked = new Set([0, 0.3, 0.6, 0.9].map((r) => pickChord(null, () => r).quality))
    expect(picked.size).toBe(4)
  })
})

describe("chordAnswerLabel", () => {
  it("names the root and the quality", () => {
    expect(chordAnswerLabel({ root: 68, quality: "major" })).toBe("G♯ major")
  })
})
