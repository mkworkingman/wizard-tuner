"use client"

import { useEffect, useRef, useState } from "react"

import { IntervalTrainingView, type IntervalResult } from "./IntervalTrainingView"
import { usePiano } from "@/hooks/usePiano"
import {
  intervalAnswerLabel,
  intervalName,
  intervalNotes,
  pickInterval,
  type Interval,
  type IntervalMode,
} from "@/lib/interval-guess"

/** Pause between the two notes of a melodic interval. */
const MELODIC_GAP_MS = 800

export function IntervalTraining() {
  const { playNote, isReady, hasFailed } = usePiano()
  const [picked, setPicked] = useState<Interval | null>(null)
  const [mode, setMode] = useState<IntervalMode>("up")
  const [result, setResult] = useState<IntervalResult>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(
    () => () => {
      clearTimeout(timerRef.current)
    },
    [],
  )

  const play = (target: Interval, playMode: IntervalMode) => {
    clearTimeout(timerRef.current)
    const [first, second] = intervalNotes(target, playMode)
    void playNote(first)
    if (playMode === "harmonic") void playNote(second)
    else timerRef.current = setTimeout(() => void playNote(second), MELODIC_GAP_MS)
  }

  const next = () => {
    const nextInterval = pickInterval(picked)
    setPicked(nextInterval)
    setResult(null)
    play(nextInterval, mode)
  }

  return (
    <IntervalTrainingView
      isReady={isReady}
      hasFailed={hasFailed}
      hasInterval={picked !== null}
      mode={mode}
      result={result}
      answer={picked === null ? "" : intervalAnswerLabel(picked)}
      onPlay={() => {
        if (picked === null) next()
        else play(picked, mode)
      }}
      onNext={next}
      onReveal={() => {
        setResult("revealed")
      }}
      onModeChange={setMode}
      onGuess={(name) => {
        if (picked === null) return
        setResult(name === intervalName(picked.semitones) ? "correct" : "incorrect")
      }}
    />
  )
}
