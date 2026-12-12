import { describe, expect, it } from "vitest"

import {
  INTERVAL_NAMES,
  intervalAnswerLabel,
  intervalName,
  intervalNotes,
  pickInterval,
  SCALE_SEMITONES,
} from "./interval-guess"

describe("intervalNotes", () => {
  const major3rd = { root: 60, semitones: 4 }

  it("goes up from the root", () => {
    expect(intervalNotes(major3rd, "up")).toEqual([60, 64])
  })

  it("goes down to the root", () => {
    expect(intervalNotes(major3rd, "down")).toEqual([64, 60])
  })

  it("lists a harmonic interval lowest first", () => {
    expect(intervalNotes(major3rd, "harmonic")).toEqual([60, 64])
  })
})

describe("intervalName", () => {
  it("maps semitones to names", () => {
    expect(intervalName(1)).toBe("Minor 2nd")
    expect(intervalName(6)).toBe("Tritone")
    expect(intervalName(12)).toBe("Octave")
  })
})

describe("pickInterval", () => {
  it("never repeats the previous size", () => {
    for (let semitones = 1; semitones <= INTERVAL_NAMES.length; semitones++) {
      for (const r of [0, 0.3, 0.6, 0.999]) {
        expect(pickInterval({ root: 60, semitones }, () => r).semitones).not.toBe(semitones)
      }
    }
  })

  it("keeps the lower note within C4 to B4 and the size within 1..12", () => {
    for (const r of [0, 0.5, 0.999]) {
      const { root, semitones } = pickInterval(null, () => r)
      expect(root).toBeGreaterThanOrEqual(60)
      expect(root).toBeLessThanOrEqual(71)
      expect(semitones).toBeGreaterThanOrEqual(1)
      expect(semitones).toBeLessThanOrEqual(12)
    }
  })
})

describe("pickInterval with a scale", () => {
  it("only picks sizes of that scale", () => {
    for (const r of [0, 0.3, 0.6, 0.999]) {
      const { semitones } = pickInterval(null, () => r, "minorPentatonic")
      expect(SCALE_SEMITONES.minorPentatonic).toContain(semitones)
    }
  })
})

describe("intervalAnswerLabel", () => {
  it("names the interval and both notes", () => {
    expect(intervalAnswerLabel({ root: 60, semitones: 4 })).toBe("Major 3rd, C4 to E4")
  })
})
