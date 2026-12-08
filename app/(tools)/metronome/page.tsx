import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

import { Metronome } from "./_components/Metronome"

export const metadata: Metadata = { title: "Metronome · Wizard Tuner" }

export default function MetronomePage() {
  return (
    <ToolCard tool="metronome" title="Metronome">
      <Metronome />
    </ToolCard>
  )
}
