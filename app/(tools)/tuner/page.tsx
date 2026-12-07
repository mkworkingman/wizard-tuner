import type { Metadata } from "next"

import { ToolCard } from "@/components/ToolCard"

import { Tuner } from "./_components/Tuner"

export const metadata: Metadata = { title: "Tuner · Wizard Tuner" }

export default function TunerPage() {
  return (
    <ToolCard tool="tuner" title="Tuner">
      <Tuner />
    </ToolCard>
  )
}
