import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

export const metadata: Metadata = { title: "Guess The Chord · Wizard Tuner" }

export default function GuessTheChordPage() {
  return (
    <ToolCard tool="ear-training" title="Guess The Chord">
      <p>To be created.</p>
    </ToolCard>
  )
}
