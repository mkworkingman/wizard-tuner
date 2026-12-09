import type { Metadata } from "next"
import Link from "next/link"

import { ToolCard } from "@/components/ToolCard"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Ear Training · Wizard Tuner" }

const GAMES = [
  { label: "Guess The Note", href: "/ear-training/guess-the-note" },
  { label: "Guess The Chord", href: "/ear-training/guess-the-chord" },
  { label: "Guess The Interval", href: "/ear-training/guess-the-interval" },
] as const

export default function EarTrainingPage() {
  return (
    <ToolCard tool="ear-training" title="Ear Training">
      <nav aria-label="Ear training games">
        <ul className="flex flex-col gap-4">
          {GAMES.map(({ label, href }) => (
            <li key={href}>
              <Button tool="ear-training" asChild>
                <Link href={href}>{label}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
    </ToolCard>
  )
}
