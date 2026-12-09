import { Button } from "@/components/ui/button"

/** What checking the last answer found: not a note name, a wrong note, the right note, or given up. */
export type GuessResult = "invalid" | "incorrect" | "correct" | "revealed" | null

export type EarTrainingViewProps = {
  isReady: boolean
  hasFailed?: boolean
  /** A note has been played and is waiting to be guessed. */
  hasNote: boolean
  /** The text in the answer field. */
  guess: string
  result: GuessResult
  /** Only white keys are played (no sharps or flats). Applies from the next note. */
  whiteKeysOnly: boolean
  /** The note with its spellings, shown once it is correct or revealed. */
  answer: string
  onNewNote: () => void
  onReplay: () => void
  onReveal: () => void
  onWhiteKeysOnlyChange: (whiteKeysOnly: boolean) => void
  onGuessChange: (text: string) => void
  onSubmit: () => void
}

const FEEDBACK: Record<"invalid" | "incorrect", string> = {
  invalid: "That isn't a note name. Try C, F# or Bb.",
  incorrect: "Not quite. Listen again and try another note.",
}

/** Presentational "guess the note": play a note, type its name, get told if it's right. */
export function EarTrainingView({
  isReady,
  hasFailed,
  hasNote,
  guess,
  result,
  whiteKeysOnly,
  answer,
  onNewNote,
  onReplay,
  onReveal,
  onWhiteKeysOnlyChange,
  onGuessChange,
  onSubmit,
}: EarTrainingViewProps) {
  const isDone = result === "correct" || result === "revealed"

  return (
    <div className="flex flex-col gap-4">
      {hasFailed && <p role="alert">Audio failed to start. Reload the page to try again.</p>}

      <div className="flex flex-wrap gap-2">
        <Button tool="ear-training" className="w-auto" disabled={!isReady} onClick={onNewNote}>
          {hasNote ? "Next note" : "Play a note"}
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!isReady || !hasNote}
          onClick={onReplay}
        >
          Play again
        </Button>
        <Button
          tool="ear-training"
          className="w-auto"
          disabled={!hasNote || isDone}
          onClick={onReveal}
        >
          Show answer
        </Button>
      </div>

      <label className="flex items-center gap-2 self-start">
        <input
          type="checkbox"
          className="size-6 accent-tool-ear-training focus-ring"
          checked={whiteKeysOnly}
          onChange={(e) => {
            onWhiteKeysOnlyChange(e.currentTarget.checked)
          }}
        />
        White keys only (no # or b)
      </label>

      <form
        className="flex flex-wrap items-center gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
      >
        <label className="flex items-center gap-4">
          Which note is it?
          <input
            type="text"
            className="h-10 w-24 rounded-control border-2 border-tool-ear-training bg-background px-2 text-foreground focus-ring disabled:opacity-50"
            value={guess}
            maxLength={3}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={!hasNote || isDone}
            onChange={(e) => {
              onGuessChange(e.currentTarget.value)
            }}
          />
        </label>
        <Button
          tool="ear-training"
          type="submit"
          className="w-auto"
          disabled={!hasNote || isDone || guess.trim() === ""}
        >
          Check
        </Button>
      </form>

      <p role="status" className="min-h-6">
        {result === "correct"
          ? `Correct! It was ${answer}.`
          : result === "revealed"
            ? `It was ${answer}.`
            : result
              ? FEEDBACK[result]
              : ""}
      </p>
    </div>
  )
}
