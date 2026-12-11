"use client"

import { useState } from "react"

import { ChordTrainingView, type ChordResult } from "./ChordTrainingView"
import { usePiano } from "@/hooks/usePiano"
import { chordAnswerLabel, chordNotes, pickChord, type Chord } from "@/lib/chord-guess"

export function ChordTraining() {
  const { playNote, isReady, hasFailed } = usePiano()
  const [chord, setChord] = useState<Chord | null>(null)
  const [result, setResult] = useState<ChordResult>(null)

  const play = (target: Chord) => {
    for (const midi of chordNotes(target)) void playNote(midi)
  }

  const next = () => {
    const picked = pickChord(chord)
    setChord(picked)
    setResult(null)
    play(picked)
  }

  return (
    <ChordTrainingView
      isReady={isReady}
      hasFailed={hasFailed}
      hasChord={chord !== null}
      result={result}
      answer={chord === null ? "" : chordAnswerLabel(chord)}
      onPlay={() => {
        if (chord === null) next()
        else play(chord)
      }}
      onNext={next}
      onReveal={() => {
        setResult("revealed")
      }}
      onGuess={(quality) => {
        if (chord === null) return
        setResult(quality === chord.quality ? "correct" : "incorrect")
      }}
    />
  )
}
