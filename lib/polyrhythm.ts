export const MIN_PART = 2
export const MAX_PART = 10
export const MIN_LAYERS = 2
export const MAX_LAYERS = 6
/** One lap of every shape lasts this many beats. */
export const CYCLE_BEATS = 4

export type Point = { x: number; y: number }

/** `parts` plus one more layer: the smallest click count not used yet, so it sounds new. */
export function addLayer(parts: number[]): number[] {
  if (parts.length >= MAX_LAYERS) return parts
  let next = MIN_PART
  while (parts.includes(next) && next < MAX_PART) next++
  return [...parts, next]
}

/** `parts` without the layer at `index`; never goes below MIN_LAYERS. */
export function removeLayer(parts: number[], index: number): number[] {
  if (parts.length <= MIN_LAYERS || index < 0 || index >= parts.length) return parts
  return parts.filter((_, i) => i !== index)
}

/** `parts` with the layer at `index` set to `value` (clamped to the allowed range). */
export function setPart(parts: number[], index: number, value: number): number[] {
  if (!Number.isFinite(value) || index < 0 || index >= parts.length) return parts
  const clamped = Math.min(MAX_PART, Math.max(MIN_PART, Math.round(value)))
  return parts.map((part, i) => (i === index ? clamped : part))
}

/** Corners of a regular polygon, the first at the top, going clockwise. */
export function polygonVertices(sides: number, center: Point, radius: number): Point[] {
  return Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides - Math.PI / 2
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
  })
}

/** Where a dot is at `phase` (0..1 = one lap) when it takes the same time per side. */
export function dotOnPolygon(vertices: Point[], phase: number) {
  const sides = vertices.length
  const position = (((phase % 1) + 1) % 1) * sides
  const edge = Math.floor(position)
  const along = position - edge
  const from = vertices[edge]
  const to = vertices[(edge + 1) % sides]
  return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along, edge }
}

/**
 * Lap progress (0..1) from the last TICK: its step, how long ago it arrived and how long a step
 * lasts. A negative `sinceTick` (the click is not heard yet) wraps back onto the previous lap.
 */
export function lapPhase(
  tickStep: number,
  sinceTick: number,
  stepSeconds: number,
  totalSteps: number,
) {
  const steps = tickStep + sinceTick / stepSeconds
  return (((steps / totalSteps) % 1) + 1) % 1
}
