import { describe, expect, it } from "vitest"

import {
  addLayer,
  dotOnPolygon,
  lapPhase,
  MAX_LAYERS,
  MAX_PART,
  MIN_PART,
  polygonVertices,
  removeLayer,
  setPart,
} from "./polyrhythm"

describe("polyrhythm", () => {
  it("adds a layer with a click count nobody uses yet, up to the maximum", () => {
    expect(addLayer([4, 3])).toEqual([4, 3, 2])
    expect(addLayer([2, 3, 4])).toEqual([2, 3, 4, 5])
    const full = Array.from({ length: MAX_LAYERS }, () => 2)
    expect(addLayer(full)).toBe(full)
  })

  it("removes a layer but never goes below two", () => {
    expect(removeLayer([4, 3, 5], 1)).toEqual([4, 5])
    const two = [4, 3]
    expect(removeLayer(two, 0)).toBe(two)
    expect(removeLayer([4, 3, 5], 3)).toEqual([4, 3, 5])
  })

  it("keeps a click count within 2..10", () => {
    expect(setPart([4, 3], 1, 10)).toEqual([4, 10])
    expect(setPart([4, 3], 0, 99)).toEqual([MAX_PART, 3])
    expect(setPart([4, 3], 0, 1)).toEqual([MIN_PART, 3])
    expect(setPart([4, 3], 5, 6)).toEqual([4, 3])
  })

  it("puts the first corner at the top", () => {
    const [top] = polygonVertices(3, { x: 10, y: 10 }, 5)
    expect(top.x).toBeCloseTo(10)
    expect(top.y).toBeCloseTo(5)
  })

  it("moves the dot along the edges and onto each corner", () => {
    const square = polygonVertices(4, { x: 0, y: 0 }, 1)
    const atCorner = dotOnPolygon(square, 0.25)
    expect(atCorner.edge).toBe(1)
    expect(atCorner.x).toBeCloseTo(square[1].x)
    expect(atCorner.y).toBeCloseTo(square[1].y)

    const half = dotOnPolygon(square, 0.125)
    expect(half.edge).toBe(0)
    expect(half.x).toBeCloseTo((square[0].x + square[1].x) / 2)
  })

  it("wraps the lap phase and handles a click that is still to be heard", () => {
    expect(lapPhase(0, 0.5, 1, 10)).toBeCloseTo(0.05)
    expect(lapPhase(9, 1.5, 1, 10)).toBeCloseTo(0.05)
    expect(lapPhase(0, -0.5, 1, 10)).toBeCloseTo(0.95)
  })
})
