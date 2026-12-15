import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { PolyrhythmView } from "@/app/(tools)/polyrhythm/_components/PolyrhythmView"

const meta = {
  title: "Components/PolyrhythmView",
  component: PolyrhythmView,
  args: {
    isPlaying: false,
    isReady: true,
    bpm: 120,
    parts: [4, 3],
    getPhase: () => 0,
    onBpmChange: fn(),
    onPartChange: fn(),
    onAddLayer: fn(),
    onRemoveLayer: fn(),
    onStart: fn(),
    onStop: fn(),
  },
} satisfies Meta<typeof PolyrhythmView>

export default meta
type Story = StoryObj<typeof meta>

// Two layers is the minimum: nothing can be removed, but one can be added.
export const Idle: Story = {
  play: async ({ canvas, args }) => {
    await fireEvent.change(canvas.getByRole("slider", { name: /layer 2/i }), {
      target: { value: "10" },
    })
    await expect(args.onPartChange).toHaveBeenCalledWith(1, 10)
    await expect(canvas.getByRole("button", { name: "Remove layer 1" })).toBeDisabled()
    await fireEvent.click(canvas.getByRole("button", { name: "Add layer" }))
    await expect(args.onAddLayer).toHaveBeenCalled()
    await fireEvent.click(canvas.getByRole("button", { name: "Start" }))
    await expect(args.onStart).toHaveBeenCalled()
  },
}

// A fixed lap position, so the dots show mid-edge without needing audio.
export const Playing: Story = {
  args: { isPlaying: true, getPhase: () => 0.4, parts: [5, 4, 7, 10] },
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Remove layer 3" }))
    await expect(args.onRemoveLayer).toHaveBeenCalledWith(2)
  },
}

// All layers in use: nothing more to add.
export const FullHouse: Story = {
  args: { parts: [4, 3, 5, 7, 8, 10] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add layer" })).toBeDisabled()
  },
}
