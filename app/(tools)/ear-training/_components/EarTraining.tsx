"use client"

import { useState } from "react"

import { EarTrainingView, type GuessResult } from "./EarTrainingView"
import { usePiano } from "@/hooks/usePiano"
import { isCorrectGuess, noteAnswerLabel, parseNoteName, pickNote } from "@/lib/note-guess"

export function EarTraining() {
  const { playNote, isReady, hasFailed } = usePiano()
  const [note, setNote] = useState<number | null>(null)
  const [guess, setGuess] = useState("")
  const [whiteKeysOnly, setWhiteKeysOnly] = useState(false)
  const [result, setResult] = useState<GuessResult>(null)

  return (
    <EarTrainingView
      isReady={isReady}
      hasFailed={hasFailed}
      hasNote={note !== null}
      guess={guess}
      whiteKeysOnly={whiteKeysOnly}
      result={result}
      answer={note === null ? "" : noteAnswerLabel(note)}
      onNewNote={() => {
        const next = pickNote(note, Math.random, whiteKeysOnly)
        setNote(next)
        setGuess("")
        setResult(null)
        void playNote(next)
      }}
      onReplay={() => {
        if (note !== null) void playNote(note)
      }}
      onWhiteKeysOnlyChange={setWhiteKeysOnly}
      onReveal={() => {
        setResult("revealed")
      }}
      onGuessChange={(text) => {
        setGuess(text)
        setResult(null)
      }}
      onSubmit={() => {
        if (note === null) return
        if (parseNoteName(guess) === null) setResult("invalid")
        else setResult(isCorrectGuess(guess, note) ? "correct" : "incorrect")
      }}
    />
  )
}
