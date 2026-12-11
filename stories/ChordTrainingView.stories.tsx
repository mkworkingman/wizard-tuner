import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { ChordTrainingView } from "@/app/(tools)/ear-training/guess-the-chord/_components/ChordTrainingView"

const meta = {
  title: "Components/ChordTrainingView",
  component: ChordTrainingView,
  args: {
    isReady: true,
    hasChord: false,
    result: null,
    answer: "",
    onPlay: fn(),
    onReveal: fn(),
    onNext: fn(),
    onGuess: fn(),
  },
} satisfies Meta<typeof ChordTrainingView>

export default meta
type Story = StoryObj<typeof meta>

export const NoChordYet: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Next" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "major" })).toBeDisabled()
    await fireEvent.click(canvas.getByRole("button", { name: "Play chord" }))
    await expect(args.onPlay).toHaveBeenCalled()
  },
}

export const Guessing: Story = {
  args: { hasChord: true },
  play: async ({ canvas, args }) => {
    await fireEvent.click(canvas.getByRole("button", { name: "diminished" }))
    await expect(args.onGuess).toHaveBeenCalledWith("diminished")
    await fireEvent.click(canvas.getByRole("button", { name: "Show answer" }))
    await expect(args.onReveal).toHaveBeenCalled()
    await fireEvent.click(canvas.getByRole("button", { name: "Next" }))
    await expect(args.onNext).toHaveBeenCalled()
  },
}

export const Incorrect: Story = {
  args: { hasChord: true, result: "incorrect" },
}

export const Correct: Story = {
  args: { hasChord: true, result: "correct", answer: "G♯ augmented" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "augmented" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
  },
}

export const Revealed: Story = {
  args: { hasChord: true, result: "revealed", answer: "D minor" },
}

export const Failed: Story = {
  args: { isReady: false, hasFailed: true },
}
