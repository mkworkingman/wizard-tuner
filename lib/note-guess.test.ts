import { describe, expect, it } from "vitest"

import {
  GUESS_NOTES,
  isBlackKey,
  isCorrectGuess,
  noteAnswerLabel,
  parseNoteName,
  pickNote,
} from "./note-guess"

describe("parseNoteName", () => {
  it.each([
    ["C", 0],
    ["c", 0],
    ["C#", 1],
    ["c♯", 1],
    ["Db", 1],
    ["d♭", 1],
    ["bb", 10],
    ["B", 11],
    ["E#", 5],
    ["Cb", 11],
    ["  f# ", 6],
  ])("reads %j as pitch class %i", (text, pitchClass) => {
    expect(parseNoteName(text)).toBe(pitchClass)
  })

  it.each(["", "H", "C##", "Cx", "C4", "do", "#C", "C#D"])("rejects %j", (text) => {
    expect(parseNoteName(text)).toBeNull()
  })
})

describe("isCorrectGuess", () => {
  it("accepts either spelling of a black key, and any octave", () => {
    expect(isCorrectGuess("C#", 61)).toBe(true)
    expect(isCorrectGuess("Db", 61)).toBe(true)
    expect(isCorrectGuess("D", 61)).toBe(false)
    expect(isCorrectGuess("C", 72)).toBe(true)
  })

  it("is false for something that isn't a note", () => {
    expect(isCorrectGuess("banana", 60)).toBe(false)
  })
})

describe("pickNote", () => {
  it("stays in C4..B4 and never repeats the previous note", () => {
    for (let previous = 60; previous <= 71; previous++) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
        const next = pickNote(previous, () => r)
        expect(GUESS_NOTES).toContain(next)
        expect(next).not.toBe(previous)
      }
    }
  })

  it("picks only white keys when asked", () => {
    for (let previous = 60; previous <= 71; previous++) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
        expect(isBlackKey(pickNote(previous, () => r, true))).toBe(false)
      }
    }
  })

  it("can pick any note first", () => {
    expect(pickNote(null, () => 0)).toBe(60)
    expect(pickNote(null, () => 0.999)).toBe(71)
  })
})

describe("noteAnswerLabel", () => {
  it("shows both spellings for black keys only", () => {
    expect(noteAnswerLabel(60)).toBe("C4")
    expect(noteAnswerLabel(68)).toBe("G♯4 / A♭4")
  })
})
