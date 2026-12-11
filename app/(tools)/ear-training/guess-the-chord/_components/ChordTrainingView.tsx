import { Button } from "@/components/ui/button"
import { CHORD_QUALITIES, type ChordQuality } from "@/lib/chord-guess"

/** What the last answer found: a wrong quality, the right one, or given up. */
export type ChordResult = "incorrect" | "correct" | "revealed" | null

export type ChordTrainingViewProps = {
  isReady: boolean
  hasFailed?: boolean
  /** A chord has been picked and is waiting to be guessed. */
  hasChord: boolean
  result: ChordResult
  /** The chord, shown once it is correct or revealed. */
  answer: string
  onPlay: () => void
  onReveal: () => void
  onNext: () => void
  onGuess: (quality: ChordQuality) => void
}

/** Presentational "guess the chord quality": play a chord, then pick its quality. */
export function ChordTrainingView({
  isReady,
  hasFailed,
  hasChord,
  result,
  answer,
  onPlay,
  onReveal,
  onNext,
  onGuess,
}: ChordTrainingViewProps) {
  const isDone = result === "correct" || result === "revealed"

  return (
    <div className="flex flex-col gap-4">
      {hasFailed && <p role="alert">Audio failed to start. Reload the page to try again.</p>}

      <div className="flex flex-wrap gap-2">
        <Button tool="ear-training" className="w-auto" disabled={!isReady} onClick={onPlay}>
          Play chord
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!hasChord || isDone}
          onClick={onReveal}
        >
          Show answer
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!isReady || !hasChord}
          onClick={onNext}
        >
          Next
        </Button>
      </div>

      <p role="status" className="min-h-6">
        {result === "correct"
          ? `Correct! It was ${answer}.`
          : result === "revealed"
            ? `It was ${answer}.`
            : result === "incorrect"
              ? "Not quite. Listen again and try another quality."
              : ""}
      </p>

      <div role="group" aria-label="Chord quality" className="grid grid-cols-2 gap-2">
        {CHORD_QUALITIES.map((quality) => (
          <Button
            key={quality}
            tool="ear-training"
            className="capitalize"
            disabled={!hasChord || isDone}
            onClick={() => {
              onGuess(quality)
            }}
          >
            {quality}
          </Button>
        ))}
      </div>
    </div>
  )
}
