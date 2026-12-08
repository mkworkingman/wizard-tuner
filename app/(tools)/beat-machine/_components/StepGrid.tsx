import { useState } from "react"
import type * as React from "react"

import type { BeatGrid } from "@/hooks/useBeatMachine"

export type StepGridProps = {
  /** One row per instrument; a non-zero value is a hit on that step. */
  grid: BeatGrid
  /** Marks one step column as playing. Static rendering only: at runtime the hook sets `data-active` through `ref`. */
  activeStep?: number
  /** Called when a cell is clicked to enable or disable that hit. */
  onToggleStep?: (instrument: string, step: number) => void
  ref?: React.Ref<HTMLDivElement>
}

const STEPS_PER_BEAT = 4

/** The cell an arrow, Home or End key moves to, or null for any other key. */
function nextCell(key: string, row: number, step: number, rows: number, steps: number) {
  switch (key) {
    case "ArrowLeft":
      return { row, step: Math.max(0, step - 1) }
    case "ArrowRight":
      return { row, step: Math.min(steps - 1, step + 1) }
    case "ArrowUp":
      return { row: Math.max(0, row - 1), step }
    case "ArrowDown":
      return { row: Math.min(rows - 1, row + 1), step }
    case "Home":
      return { row, step: 0 }
    case "End":
      return { row, step: steps - 1 }
    default:
      return null
  }
}

/**
 * One row per instrument, one cell per step, grouped into beats of four (two beats per line on
 * narrow screens). Filled cells are hits and toggle on click. The grid is a single tab stop:
 * arrows, Home and End move between cells. Every cell carries `data-step` so the playing column
 * can be marked without re-rendering.
 */
export function StepGrid({ grid, activeStep, onToggleStep, ref }: StepGridProps) {
  const [tabStop, setTabStop] = useState({ row: 0, step: 0 })
  const rows = Object.entries(grid)

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    row: number,
    step: number,
  ) => {
    const next = nextCell(event.key, row, step, rows.length, rows[row]?.[1].length ?? 0)
    if (!next) return
    event.preventDefault()
    event.currentTarget
      .closest('[data-slot="step-grid"]')
      ?.querySelector<HTMLElement>(
        `[data-row="${String(next.row)}"][data-step="${String(next.step)}"]`,
      )
      ?.focus()
  }

  return (
    <div ref={ref} data-slot="step-grid" className="flex flex-col gap-4 md:gap-2">
      {rows.map(([instrument, steps], row) => (
        <div
          key={instrument}
          role="group"
          aria-label={instrument}
          className="flex flex-col gap-2 md:flex-row md:items-center"
        >
          <span className="w-16 shrink-0 text-sm capitalize">{instrument}</span>
          <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
            {Array.from({ length: Math.ceil(steps.length / STEPS_PER_BEAT) }, (_, beat) => (
              <div key={beat} className="grid grid-cols-4 gap-1">
                {steps
                  .slice(beat * STEPS_PER_BEAT, (beat + 1) * STEPS_PER_BEAT)
                  .map((hit, offset) => {
                    const step = beat * STEPS_PER_BEAT + offset
                    return (
                      <button
                        key={step}
                        type="button"
                        aria-label={`Step ${String(step + 1)}`}
                        aria-pressed={hit !== 0}
                        tabIndex={row === tabStop.row && step === tabStop.step ? 0 : -1}
                        onClick={() => onToggleStep?.(instrument, step)}
                        onFocus={() => {
                          setTabStop({ row, step })
                        }}
                        onKeyDown={(event) => {
                          handleKeyDown(event, row, step)
                        }}
                        data-row={row}
                        data-step={step}
                        data-hit={hit ? "" : undefined}
                        data-active={step === activeStep ? "" : undefined}
                        className="h-8 cursor-pointer rounded-control border-2 border-tool-beat-machine focus-ring data-hit:bg-tool-beat-machine/40 data-active:border-foreground data-active:data-hit:bg-tool-beat-machine"
                      />
                    )
                  })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
