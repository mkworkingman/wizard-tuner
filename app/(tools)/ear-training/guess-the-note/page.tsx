import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

import { EarTraining } from "./_components/EarTraining"

export const metadata: Metadata = { title: "Guess The Note · Wizard Tuner" }

export default function GuessTheNotePage() {
  return (
    <ToolCard tool="ear-training" title="Guess The Note">
      <EarTraining />
    </ToolCard>
  )
}
