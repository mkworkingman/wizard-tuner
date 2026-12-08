"use client"

import { useState } from "react"

import { MetronomeView } from "./MetronomeView"
import { useBeatMachine } from "@/hooks/useBeatMachine"
import { metronomeGrid, parseAccentEvery } from "@/lib/metronome"

const DEFAULT_ACCENT_EVERY = 4
const INITIAL_GRID = metronomeGrid(DEFAULT_ACCENT_EVERY)

export function Metronome() {
  const { startAudio, stopAudio, replaceGrid, setBpm, bpm, isPlaying, isReady, hasFailed } =
    useBeatMachine({ initialGrid: INITIAL_GRID, stepsPerBeat: 1, storageKey: null })
  const [hasAccent, setHasAccent] = useState(true)
  const [accentEvery, setAccentEvery] = useState(DEFAULT_ACCENT_EVERY)
  const [text, setText] = useState(String(DEFAULT_ACCENT_EVERY))

  return (
    <MetronomeView
      isPlaying={isPlaying}
      isReady={isReady}
      hasFailed={hasFailed}
      bpm={bpm}
      hasAccent={hasAccent}
      accentEvery={text}
      onBpmChange={setBpm}
      onHasAccentChange={(next) => {
        setHasAccent(next)
        replaceGrid(metronomeGrid(next ? accentEvery : null))
      }}
      onAccentEveryChange={(next) => {
        setText(next)
        const value = parseAccentEvery(next)
        if (value === null || value === accentEvery) return
        setAccentEvery(value)
        replaceGrid(metronomeGrid(value))
      }}
      onAccentEveryBlur={() => {
        setText(String(accentEvery))
      }}
      onStart={() => void startAudio()}
      onStop={stopAudio}
    />
  )
}
