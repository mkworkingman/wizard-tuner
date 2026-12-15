import { Slider } from "@/components/Slider"
import { StartStopButton } from "@/components/StartStopButton"
import { Button } from "@/components/ui/button"
import { MAX_BPM, MIN_BPM } from "@/hooks/useBeatMachine"
import { MAX_LAYERS, MAX_PART, MIN_LAYERS, MIN_PART } from "@/lib/polyrhythm"

import { PolyrhythmCanvas } from "./PolyrhythmCanvas"

// Written out in full so Tailwind sees every class; the order matches the canvas colours.
const LAYER_SWATCHES = [
  "bg-polyrhythm-layer-1",
  "bg-polyrhythm-layer-2",
  "bg-polyrhythm-layer-3",
  "bg-polyrhythm-layer-4",
  "bg-polyrhythm-layer-5",
  "bg-polyrhythm-layer-6",
]

export type PolyrhythmViewProps = {
  isPlaying: boolean
  isReady: boolean
  hasFailed?: boolean
  bpm: number
  /** Clicks per lap of each layer, MIN_LAYERS to MAX_LAYERS of them. */
  parts: number[]
  /** Lap progress 0..1, read once per animation frame while playing. */
  getPhase: () => number
  onBpmChange: (bpm: number) => void
  onPartChange: (index: number, value: number) => void
  onAddLayer: () => void
  onRemoveLayer: (index: number) => void
  onStart: () => void
  onStop: () => void
}

/** Presentational polyrhythm: the shapes with their dots, Start/Stop, tempo and the layers. */
export function PolyrhythmView({
  isPlaying,
  isReady,
  hasFailed,
  bpm,
  parts,
  getPhase,
  onBpmChange,
  onPartChange,
  onAddLayer,
  onRemoveLayer,
  onStart,
  onStop,
}: PolyrhythmViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <StartStopButton
        tool="polyrhythm"
        isRunning={isPlaying}
        disabled={!isReady}
        onStart={onStart}
        onStop={onStop}
      />

      {hasFailed && <p role="alert">Audio failed to start. Reload the page to try again.</p>}

      <div className="grid items-center gap-4 md:grid-cols-2 md:gap-8">
        <PolyrhythmCanvas parts={parts} isPlaying={isPlaying} getPhase={getPhase} />

        <div className="flex flex-col gap-4">
          <Slider
            label={`Tempo: ${String(bpm)} BPM`}
            value={bpm}
            min={MIN_BPM}
            max={MAX_BPM}
            onChange={onBpmChange}
          />

          {parts.map((part, index) => (
            // Layers have no identity beyond their place in the list.
            <div key={index} className="flex flex-wrap items-center gap-2 sm:gap-4">
              <span aria-hidden className={`size-4 rounded-full ${LAYER_SWATCHES[index]}`} />
              <Slider
                label={`Layer ${String(index + 1)}: ${String(part)}`}
                value={part}
                min={MIN_PART}
                max={MAX_PART}
                onChange={(value) => {
                  onPartChange(index, value)
                }}
              />
              <Button
                tool="polyrhythm"
                className="min-h-10 w-auto px-4 text-base"
                disabled={parts.length <= MIN_LAYERS}
                aria-label={`Remove layer ${String(index + 1)}`}
                onClick={() => {
                  onRemoveLayer(index)
                }}
              >
                Remove
              </Button>
            </div>
          ))}

          <Button
            tool="polyrhythm"
            className="min-h-10 w-auto self-start px-4 text-base"
            disabled={parts.length >= MAX_LAYERS}
            onClick={onAddLayer}
          >
            Add layer
          </Button>
        </div>
      </div>
    </div>
  )
}
