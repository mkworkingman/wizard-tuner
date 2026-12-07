"use client"

import { TunerView } from "./TunerView"
import { useTuner } from "@/hooks/useTuner"

export function Tuner() {
  const { start, stop, reading, error, isListening, isReady } = useTuner()

  return (
    <TunerView
      isListening={isListening}
      isReady={isReady}
      reading={reading}
      error={error}
      onStart={() => void start()}
      onStop={stop}
    />
  )
}
