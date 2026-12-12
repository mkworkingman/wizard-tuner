import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

export const metadata: Metadata = { title: "Polyrhythm · Wizard Tuner" }

export default function PolyrhythmPage() {
  return (
    <ToolCard tool="polyrhythm" title="Polyrhythm">
      <p>Coming soon.</p>
    </ToolCard>
  )
}
