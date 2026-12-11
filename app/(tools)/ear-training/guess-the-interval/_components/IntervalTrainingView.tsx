import { Button } from "@/components/ui/button"
import { INTERVAL_NAMES, type IntervalMode, type IntervalName } from "@/lib/interval-guess"

/** What the last answer found: a wrong interval, the right one, or given up. */
export type IntervalResult = "incorrect" | "correct" | "revealed" | null

export type IntervalTrainingViewProps = {
  isReady: boolean
  hasFailed?: boolean
  /** An interval has been picked and is waiting to be guessed. */
  hasInterval: boolean
  /** How the two notes are played. Applies to the next play, including a replay. */
  mode: IntervalMode
  result: IntervalResult
  /** The interval with its notes, shown once it is correct or revealed. */
  answer: string
  onPlay: () => void
  onReveal: () => void
  onNext: () => void
  onModeChange: (mode: IntervalMode) => void
  onGuess: (name: IntervalName) => void
}

const MODE_LABELS: Record<IntervalMode, string> = {
  up: "Melodic up",
  down: "Melodic down",
  harmonic: "Harmonic",
}

/** Presentational "guess the interval": play two notes, then pick the interval between them. */
export function IntervalTrainingView({
  isReady,
  hasFailed,
  hasInterval,
  mode,
  result,
  answer,
  onPlay,
  onReveal,
  onNext,
  onModeChange,
  onGuess,
}: IntervalTrainingViewProps) {
  const isDone = result === "correct" || result === "revealed"

  return (
    <div className="flex flex-col gap-4">
      {hasFailed && <p role="alert">Audio failed to start. Reload the page to try again.</p>}

      <div className="flex flex-wrap gap-2">
        <Button tool="ear-training" className="w-auto" disabled={!isReady} onClick={onPlay}>
          Play interval
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!hasInterval || isDone}
          onClick={onReveal}
        >
          Show answer
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!isReady || !hasInterval}
          onClick={onNext}
        >
          Next
        </Button>
      </div>

      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-2">How to play it</legend>
        {(Object.keys(MODE_LABELS) as IntervalMode[]).map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="interval-mode"
              className="size-6 accent-tool-ear-training focus-ring"
              checked={mode === option}
              onChange={() => {
                onModeChange(option)
              }}
            />
            {MODE_LABELS[option]}
          </label>
        ))}
      </fieldset>

      <p role="status" className="min-h-6">
        {result === "correct"
          ? `Correct! It was ${answer}.`
          : result === "revealed"
            ? `It was ${answer}.`
            : result === "incorrect"
              ? "Not quite. Listen again and try another interval."
              : ""}
      </p>

      <div role="group" aria-label="Interval" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {INTERVAL_NAMES.map((name) => (
          <Button
            key={name}
            tool="ear-training"
            disabled={!hasInterval || isDone}
            onClick={() => {
              onGuess(name)
            }}
          >
            {name}
          </Button>
        ))}
      </div>
    </div>
  )
}
