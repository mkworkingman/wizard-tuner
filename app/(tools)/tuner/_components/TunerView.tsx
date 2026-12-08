import { StartStopButton } from "@/components/StartStopButton"
import type { TunerError, TunerReading } from "@/hooks/useTuner"

const IN_TUNE_CENTS = 5

const ERROR_MESSAGES: Record<TunerError, string> = {
  microphone: "Can't use the microphone. Allow access in your browser, then press Start again.",
  detector: "The pitch detector failed to load. Reload the page to try again.",
}

export type TunerViewProps = {
  isListening: boolean
  isReady: boolean
  reading: TunerReading | null
  error: TunerError | null
  onStart: () => void
  onStop: () => void
}

function describeReading(reading: TunerReading | null, isListening: boolean) {
  if (!reading) return isListening ? "Play a note" : "Press Start and play a note"
  if (Math.abs(reading.cents) <= IN_TUNE_CENTS) return "In tune"
  return `${String(Math.abs(reading.cents))} cents ${reading.cents < 0 ? "flat" : "sharp"}`
}

/** Presentational tuner: a Start/Stop toggle, the detected note and how far off it is. */
export function TunerView({
  isListening,
  isReady,
  reading,
  error,
  onStart,
  onStop,
}: TunerViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <StartStopButton
        tool="tuner"
        isRunning={isListening}
        disabled={!isReady}
        onStart={onStart}
        onStop={onStop}
      />

      {error && <p role="alert">{ERROR_MESSAGES[error]}</p>}

      <div className="flex flex-col items-center gap-4">
        {/* Only the note name is announced: cents change many times a second. */}
        <p role="status" aria-label="Detected note" className="h-24 font-display text-8xl">
          {reading ? (
            <>
              {reading.name}
              <sub className="text-2xl">{reading.octave}</sub>
            </>
          ) : (
            "–"
          )}
        </p>

        {/* Decorative: the text below says the same. */}
        <div aria-hidden className="relative h-8 w-full max-w-md border-b-2 border-border">
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-2 border-tool-tuner" />
          {reading && (
            <div
              className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-control bg-foreground transition-[left]"
              style={{ left: `${String(50 + reading.cents)}%` }}
            />
          )}
        </div>

        <p>{describeReading(reading, isListening)}</p>
        <p className="h-6 text-muted-foreground">{reading && `${reading.freq.toFixed(1)} Hz`}</p>
      </div>
    </div>
  )
}
