import { describe, expect, it } from "vitest"

import { frequencyToNote, midiToFrequency, midiToNote } from "./note"

describe("midiToFrequency / midiToNote", () => {
  it("maps MIDI numbers to equal-tempered pitches", () => {
    expect(midiToFrequency(69)).toBe(440)
    expect(midiToFrequency(60)).toBeCloseTo(261.626, 3)
    expect(midiToNote(60)).toEqual({ name: "C", octave: 4 })
    expect(midiToNote(71)).toEqual({ name: "B", octave: 4 })
    expect(midiToNote(61)).toEqual({ name: "C♯", octave: 4 })
  })
})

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
