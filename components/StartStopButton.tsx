import type { Tool } from "@/components/ToolCard"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type StartStopButtonProps = {
  tool: Tool
  isRunning: boolean
  disabled?: boolean
  onStart: () => void
  onStop: () => void
}

/** Start/Stop toggle in a tool's colour. */
export function StartStopButton({
  tool,
  isRunning,
  disabled,
  onStart,
  onStop,
}: StartStopButtonProps) {
  return (
    <Button
      tool={tool}
      className="w-auto self-start"
      onClick={isRunning ? onStop : onStart}
      disabled={disabled}
    >
      {/* Both labels share one grid cell, so the button is as wide as the longer one and never shifts. */}
      <span className="grid">
        <span className={cn("col-start-1 row-start-1", isRunning && "invisible")}>Start</span>
        <span className={cn("col-start-1 row-start-1", !isRunning && "invisible")}>Stop</span>
      </span>
    </Button>
  )
}
