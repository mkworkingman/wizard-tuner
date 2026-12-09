import type { Metadata } from "next"

import { BackLink } from "@/components/BackLink"
import { ToolCard } from "@/components/ToolCard"

export const metadata: Metadata = { title: "Guess The Interval · Wizard Tuner" }

export default function GuessTheIntervalPage() {
  return (
    <ToolCard tool="ear-training" title="Guess The Interval">
      <BackLink href="/ear-training">Ear Training</BackLink>
      <p>To be created.</p>
    </ToolCard>
  )
}
