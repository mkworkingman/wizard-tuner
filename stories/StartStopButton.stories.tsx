import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { StartStopButton } from "@/components/StartStopButton"

const meta = {
  title: "Components/StartStopButton",
  component: StartStopButton,
  args: { tool: "metronome", isRunning: false, onStart: fn(), onStop: fn() },
} satisfies Meta<typeof StartStopButton>

export default meta
type Story = StoryObj<typeof meta>

export const Stopped: Story = {
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Start" }))
    await expect(args.onStart).toHaveBeenCalledOnce()
    await expect(args.onStop).not.toHaveBeenCalled()
  },
}

export const Running: Story = {
  args: { isRunning: true },
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Stop" }))
    await expect(args.onStop).toHaveBeenCalledOnce()
  },
}
