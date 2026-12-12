import { Button } from "@/components/ui/button"
import {
  intervalName,
  SCALE_SEMITONES,
  type IntervalMode,
  type IntervalName,
  type IntervalScale,
} from "@/lib/interval-guess"

/** What the last answer found: a wrong interval, the right one, or given up. */
export type IntervalResult = "incorrect" | "correct" | "revealed" | null

export type IntervalTrainingViewProps = {
  isReady: boolean
  hasFailed?: boolean
  /** An interval has been picked and is waiting to be guessed. */
  hasInterval: boolean
  /** How the two notes are played. Applies to the next play, including a replay. */
  mode: IntervalMode
  /** Which intervals are asked about and offered as answers. */
  scale: IntervalScale
  result: IntervalResult
  /** The interval with its notes, shown once it is correct or revealed. */
  answer: string
  onPlay: () => void
  onReveal: () => void
  onNext: () => void
  onModeChange: (mode: IntervalMode) => void
  onScaleChange: (scale: IntervalScale) => void
  onGuess: (name: IntervalName) => void
}

const MODE_LABELS: Record<IntervalMode, string> = {
  up: "Melodic up",
  down: "Melodic down",
  harmonic: "Harmonic",
}

const SCALE_LABELS: Record<IntervalScale, string> = {
  major: "Major",
  minor: "Minor",
  majorPentatonic: "Major pentatonic",
  minorPentatonic: "Minor pentatonic",
  chromatic: "Chromatic",
}

type RadioOptionsProps<T extends string> = {
  legend: string
  name: string
  labels: Record<T, string>
  value: T
  onChange: (value: T) => void
}

function RadioOptions<T extends string>({
  legend,
  name,
  labels,
  value,
  onChange,
}: RadioOptionsProps<T>) {
  return (
    <fieldset className="flex flex-wrap gap-4">
      <legend className="mb-2">{legend}</legend>
      {(Object.keys(labels) as T[]).map((option) => (
        <label key={option} className="flex items-center gap-2">
          <input
            type="radio"
            name={name}
            className="size-6 accent-tool-ear-training focus-ring"
            checked={value === option}
            onChange={() => {
              onChange(option)
            }}
          />
          {labels[option]}
        </label>
      ))}
    </fieldset>
  )
}

/** Presentational "guess the interval": play two notes, then pick the interval between them. */
export function IntervalTrainingView({
  isReady,
  hasFailed,
  hasInterval,
  mode,
  scale,
  result,
  answer,
  onPlay,
  onReveal,
  onNext,
  onModeChange,
  onScaleChange,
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

      <RadioOptions
        legend="Scale"
        name="interval-scale"
        labels={SCALE_LABELS}
        value={scale}
        onChange={onScaleChange}
      />

      <RadioOptions
        legend="How to play it"
        name="interval-mode"
        labels={MODE_LABELS}
        value={mode}
        onChange={onModeChange}
      />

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
        {SCALE_SEMITONES[scale].map(intervalName).map((name) => (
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
