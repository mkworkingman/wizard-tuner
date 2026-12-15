"use client"

import { useState } from "react"

import { PolyrhythmView } from "./PolyrhythmView"
import { usePolyrhythm } from "@/hooks/usePolyrhythm"
import { addLayer, removeLayer, setPart } from "@/lib/polyrhythm"

export function Polyrhythm() {
  const [parts, setParts] = useState([4, 3])
  const { startAudio, stopAudio, setBpm, getPhase, bpm, isPlaying, isReady, hasFailed } =
    usePolyrhythm(parts)

  return (
    <PolyrhythmView
      isPlaying={isPlaying}
      isReady={isReady}
      hasFailed={hasFailed}
      bpm={bpm}
      parts={parts}
      getPhase={getPhase}
      onBpmChange={setBpm}
      onPartChange={(index, value) => {
        setParts((current) => setPart(current, index, value))
      }}
      onAddLayer={() => {
        setParts(addLayer)
      }}
      onRemoveLayer={(index) => {
        setParts((current) => removeLayer(current, index))
      }}
      onStart={() => void startAudio()}
      onStop={stopAudio}
    />
  )
}
