import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

import { Polyrhythm } from "./_components/Polyrhythm"

export const metadata: Metadata = { title: "Polyrhythm · Wizard Tuner" }

export default function PolyrhythmPage() {
  return (
    <ToolCard tool="polyrhythm" title="Polyrhythm">
      <Polyrhythm />
    </ToolCard>
  )
}
