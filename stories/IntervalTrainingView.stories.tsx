import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { IntervalTrainingView } from "@/app/(tools)/ear-training/guess-the-interval/_components/IntervalTrainingView"

const meta = {
  title: "Components/IntervalTrainingView",
  component: IntervalTrainingView,
  args: {
    isReady: true,
    hasInterval: false,
    mode: "up",
    scale: "chromatic",
    result: null,
    answer: "",
    onPlay: fn(),
    onReveal: fn(),
    onNext: fn(),
    onModeChange: fn(),
    onScaleChange: fn(),
    onGuess: fn(),
  },
} satisfies Meta<typeof IntervalTrainingView>

export default meta
type Story = StoryObj<typeof meta>

export const NoIntervalYet: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Next" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Perfect 5th" })).toBeDisabled()
    await fireEvent.click(canvas.getByRole("button", { name: "Play interval" }))
    await expect(args.onPlay).toHaveBeenCalled()
  },
}

export const Guessing: Story = {
  args: { hasInterval: true },
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "Tritone" }))
    await expect(args.onGuess).toHaveBeenCalledWith("Tritone")
    await fireEvent.click(canvas.getByRole("button", { name: "Show answer" }))
    await expect(args.onReveal).toHaveBeenCalled()
    await fireEvent.click(canvas.getByRole("button", { name: "Next" }))
    await expect(args.onNext).toHaveBeenCalled()
  },
}

export const Harmonic: Story = {
  args: { hasInterval: true, mode: "harmonic" },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("radio", { name: "Harmonic" })).toBeChecked()
    await fireEvent.click(canvas.getByRole("radio", { name: "Melodic down" }))
    await expect(args.onModeChange).toHaveBeenCalledWith("down")
  },
}

export const MajorPentatonic: Story = {
  args: { hasInterval: true, scale: "majorPentatonic" },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("radio", { name: "Major pentatonic" })).toBeChecked()
    await expect(canvas.getByRole("button", { name: "Major 3rd" })).toBeEnabled()
    await expect(canvas.queryByRole("button", { name: "Tritone" })).not.toBeInTheDocument()
    await fireEvent.click(canvas.getByRole("radio", { name: "Minor" }))
    await expect(args.onScaleChange).toHaveBeenCalledWith("minor")
  },
}

export const Incorrect: Story = {
  args: { hasInterval: true, result: "incorrect" },
}

export const Correct: Story = {
  args: { hasInterval: true, result: "correct", answer: "Major 3rd, C4 to E4" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Octave" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
  },
}

export const Revealed: Story = {
  args: { hasInterval: true, result: "revealed", answer: "Minor 7th, A4 to G5" },
}

export const Failed: Story = {
  args: { isReady: false, hasFailed: true },
}
