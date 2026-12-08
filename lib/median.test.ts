import { expect, it } from "vitest"

import { median } from "./median"

it("ignores a stray outlier and does not mutate its input", () => {
  const values = [440, 880, 441]
  expect(median(values)).toBe(441)
  expect(values).toEqual([440, 880, 441])
  expect(median([2, 1])).toBe(1)
})
