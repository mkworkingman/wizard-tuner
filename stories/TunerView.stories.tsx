import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { TunerView } from "@/app/(tools)/tuner/_components/TunerView"

const meta = {
  title: "Components/TunerView",
  component: TunerView,
  args: {
    isListening: false,
    isReady: true,
    reading: null,
    error: null,
    onStart: fn(),
    onStop: fn(),
  },
} satisfies Meta<typeof TunerView>

export default meta
type Story = StoryObj<typeof meta>

export const Stopped: Story = {
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Start" }))
    await expect(args.onStart).toHaveBeenCalledOnce()
  },
}

export const Flat: Story = {
  args: { isListening: true, reading: { name: "E", octave: 2, cents: -23, freq: 81.3 } },
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Stop" }))
    await expect(args.onStop).toHaveBeenCalledOnce()
  },
}

export const InTune: Story = {
  args: { isListening: true, reading: { name: "A", octave: 4, cents: 1, freq: 440.3 } },
}

export const MicrophoneBlocked: Story = {
  args: { error: "microphone" },
}

export const NotReady: Story = {
  args: { isReady: false },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole("button", { name: "Start" })
    await expect(button).toBeDisabled()
    await fireEvent.click(button)
    await expect(args.onStart).not.toHaveBeenCalled()
  },
}
