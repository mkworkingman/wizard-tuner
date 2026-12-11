import type { Metadata } from "next"

import { BackLink } from "@/components/BackLink"
import { ToolCard } from "@/components/ToolCard"

import { IntervalTraining } from "./_components/IntervalTraining"

export const metadata: Metadata = { title: "Guess The Interval · Wizard Tuner" }

export default function GuessTheIntervalPage() {
  return (
    <ToolCard tool="ear-training" title="Guess The Interval">
      <BackLink href="/ear-training">Ear Training</BackLink>
      <IntervalTraining />
    </ToolCard>
  )
}
