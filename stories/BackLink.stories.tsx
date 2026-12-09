import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"

import { BackLink } from "@/components/BackLink"

const meta = {
  title: "Components/BackLink",
  component: BackLink,
  args: { href: "/ear-training", children: "Ear Training" },
} satisfies Meta<typeof BackLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Ear Training" })).toHaveAttribute(
      "href",
      "/ear-training",
    )
  },
}
