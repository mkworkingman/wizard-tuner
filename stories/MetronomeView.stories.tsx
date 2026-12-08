import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { MetronomeView } from "@/app/(tools)/metronome/_components/MetronomeView"

const meta = {
  title: "Components/MetronomeView",
  component: MetronomeView,
  args: {
    isPlaying: false,
    isReady: true,
    bpm: 120,
    hasAccent: true,
    accentEvery: "4",
    onBpmChange: fn(),
    onHasAccentChange: fn(),
    onAccentEveryChange: fn(),
    onAccentEveryBlur: fn(),
    onStart: fn(),
    onStop: fn(),
  },
} satisfies Meta<typeof MetronomeView>

export default meta
type Story = StoryObj<typeof meta>

export const WithAccent: Story = {
  play: async ({ canvas, args }) => {
    await fireEvent.change(canvas.getByRole("spinbutton", { name: /accent every/i }), {
      target: { value: "5" },
    })
    await expect(args.onAccentEveryChange).toHaveBeenCalledWith("5")
    const checkbox = canvas.getByRole("checkbox", { name: "Accent click" })
    await fireEvent.click(checkbox)
    await expect(args.onHasAccentChange).toHaveBeenCalledWith(false)
  },
}

export const WithoutAccent: Story = {
  args: { hasAccent: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("spinbutton", { name: /accent every/i })).toBeDisabled()
  },
}
