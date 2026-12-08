import type * as React from "react"

import { StepGrid } from "./StepGrid"
import { Slider } from "@/components/Slider"
import { StartStopButton } from "@/components/StartStopButton"
import { MAX_BPM, MIN_BPM, type BeatGrid } from "@/hooks/useBeatMachine"

export type BeatMachineViewProps = {
  isPlaying: boolean
  isReady: boolean
  hasFailed?: boolean
  grid: BeatGrid
  bpm: number
  onBpmChange: (bpm: number) => void
  onStart: () => void
  onStop: () => void
  onToggleStep?: (instrument: string, step: number) => void
  stepGridRef?: React.Ref<HTMLDivElement>
  activeStep?: number
}

/** Presentational beat machine: a Start/Stop toggle above the step grid. */
export function BeatMachineView({
  isPlaying,
  isReady,
  hasFailed,
  grid,
  bpm,
  onBpmChange,
  onStart,
  onStop,
  onToggleStep,
  stepGridRef,
  activeStep,
}: BeatMachineViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <StartStopButton
        tool="beat-machine"
        isRunning={isPlaying}
        disabled={!isReady}
        onStart={onStart}
        onStop={onStop}
      />

      {hasFailed && <p role="alert">Audio failed to start. Reload the page to try again.</p>}

      <Slider
        label={`Tempo: ${String(bpm)} BPM`}
        value={bpm}
        min={MIN_BPM}
        max={MAX_BPM}
        onChange={onBpmChange}
      />

      <StepGrid ref={stepGridRef} grid={grid} activeStep={activeStep} onToggleStep={onToggleStep} />
    </div>
  )
}
