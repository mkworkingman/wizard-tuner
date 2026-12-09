import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fireEvent, fn } from "storybook/test"

import { EarTrainingView } from "@/app/(tools)/ear-training/guess-the-note/_components/EarTrainingView"

const meta = {
  title: "Components/EarTrainingView",
  component: EarTrainingView,
  args: {
    isReady: true,
    hasNote: false,
    guess: "",
    result: null,
    whiteKeysOnly: false,
    answer: "",
    onNewNote: fn(),
    onReplay: fn(),
    onReveal: fn(),
    onWhiteKeysOnlyChange: fn(),
    onGuessChange: fn(),
    onSubmit: fn(),
  },
} satisfies Meta<typeof EarTrainingView>

export default meta
type Story = StoryObj<typeof meta>

export const NoNoteYet: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("textbox", { name: "Which note is it?" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Play again" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
    await fireEvent.click(canvas.getByRole("button", { name: "Play a note" }))
    await expect(args.onNewNote).toHaveBeenCalled()
  },
}

export const Guessing: Story = {
  args: { hasNote: true, guess: "Db" },
  play: async ({ canvas, args }) => {
    await fireEvent.change(canvas.getByRole("textbox", { name: "Which note is it?" }), {
      target: { value: "C#" },
    })
    await expect(args.onGuessChange).toHaveBeenCalledWith("C#")
    await fireEvent.click(canvas.getByRole("button", { name: "Check" }))
    await expect(args.onSubmit).toHaveBeenCalled()
    await fireEvent.click(canvas.getByRole("button", { name: "Play again" }))
    await expect(args.onReplay).toHaveBeenCalled()
    await fireEvent.click(canvas.getByRole("button", { name: "Show answer" }))
    await expect(args.onReveal).toHaveBeenCalled()
  },
}

export const WhiteKeysOnly: Story = {
  args: { whiteKeysOnly: true },
  play: async ({ canvas, args }) => {
    const checkbox = canvas.getByRole("checkbox", { name: "White keys only (no # or b)" })
    await expect(checkbox).toBeChecked()
    await fireEvent.click(checkbox)
    await expect(args.onWhiteKeysOnlyChange).toHaveBeenCalledWith(false)
  },
}

export const Incorrect: Story = {
  args: { hasNote: true, guess: "D", result: "incorrect" },
}

export const NotANote: Story = {
  args: { hasNote: true, guess: "H", result: "invalid" },
}

export const Correct: Story = {
  args: { hasNote: true, guess: "Db", result: "correct", answer: "C♯4 / D♭4" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Which note is it?" })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: "Check" })).toBeDisabled()
  },
}

export const Revealed: Story = {
  args: { hasNote: true, result: "revealed", answer: "G♯4 / A♭4" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Show answer" })).toBeDisabled()
  },
}

export const Failed: Story = {
  args: { isReady: false, hasFailed: true },
}
