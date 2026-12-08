import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { StepGrid } from "@/app/(tools)/beat-machine/_components/StepGrid"
import { expect, fireEvent, fn, userEvent, within } from "storybook/test"
import { INITIAL_GRID } from "@/hooks/useBeatMachine"

const meta = {
  title: "Components/StepGrid",
  component: StepGrid,
  args: { grid: INITIAL_GRID },
} satisfies Meta<typeof StepGrid>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { onToggleStep: fn() },
  play: async ({ canvas, args }) => {
    const kick = within(canvas.getByRole("group", { name: "kick" }))
    await fireEvent.click(kick.getByRole("button", { name: "Step 2" }))
    await expect(args.onToggleStep).toHaveBeenCalledOnce()
    await expect(args.onToggleStep).toHaveBeenCalledWith("kick", 1)

    // One tab stop; arrows move between cells.
    const snare = within(canvas.getByRole("group", { name: "snare" }))
    const first = kick.getByRole("button", { name: "Step 1" })
    await userEvent.tab()
    await expect(first).toHaveFocus()
    await userEvent.keyboard("{ArrowRight}{ArrowDown}")
    await expect(snare.getByRole("button", { name: "Step 2" })).toHaveFocus()
    await userEvent.keyboard("{End}")
    await expect(snare.getByRole("button", { name: "Step 16" })).toHaveFocus()
    await userEvent.keyboard("{Home}{ArrowUp}")
    await expect(first).toHaveFocus()
    first.blur()
  },
}

/** The playing step is filled. */
export const ActiveStep: Story = {
  args: { activeStep: 4 },
}
