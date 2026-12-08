import { Slider } from "@/components/Slider"
import { StartStopButton } from "@/components/StartStopButton"
import { MAX_BPM, MIN_BPM } from "@/hooks/useBeatMachine"
import { MAX_ACCENT_EVERY, MIN_ACCENT_EVERY } from "@/lib/metronome"

export type MetronomeViewProps = {
  isPlaying: boolean
  isReady: boolean
  hasFailed?: boolean
  bpm: number
  hasAccent: boolean
  /** The text in the accent field, which may be incomplete while typing. */
  accentEvery: string
  onBpmChange: (bpm: number) => void
  onHasAccentChange: (hasAccent: boolean) => void
  onAccentEveryChange: (text: string) => void
  onAccentEveryBlur: () => void
  onStart: () => void
  onStop: () => void
}

/** Presentational metronome: Start/Stop, tempo and the accent settings. */
export function MetronomeView({
  isPlaying,
  isReady,
  hasFailed,
  bpm,
  hasAccent,
  accentEvery,
  onBpmChange,
  onHasAccentChange,
  onAccentEveryChange,
  onAccentEveryBlur,
  onStart,
  onStop,
}: MetronomeViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <StartStopButton
        tool="metronome"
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

      <label className="flex items-center gap-2 self-start">
        <input
          type="checkbox"
          className="size-6 accent-tool-metronome focus-ring"
          checked={hasAccent}
          onChange={(e) => {
            onHasAccentChange(e.currentTarget.checked)
          }}
        />
        Accent click
      </label>

      <label className="flex items-center gap-4 self-start">
        Accent every
        <input
          type="number"
          className="h-10 w-24 rounded-control border-2 border-tool-metronome bg-background px-2 text-foreground focus-ring disabled:opacity-50"
          min={MIN_ACCENT_EVERY}
          max={MAX_ACCENT_EVERY}
          step={1}
          value={accentEvery}
          disabled={!hasAccent}
          onChange={(e) => {
            onAccentEveryChange(e.currentTarget.value)
          }}
          onBlur={onAccentEveryBlur}
        />
        beats
      </label>
    </div>
  )
}
