"use client"

import { useEffect, useRef } from "react"

import { dotOnPolygon, polygonVertices, type Point } from "@/lib/polyrhythm"

export type PolyrhythmCanvasProps = {
  /** Sides of each shape, which are also its clicks per lap. */
  parts: number[]
  isPlaying: boolean
  /** Lap progress 0..1; called once per animation frame while playing. */
  getPhase: () => number
}

const HIT_SECONDS = 0.25

// Canvas cannot use utility classes, so it reads the same tokens from the CSS variables.
function readColors(count: number): string[] {
  const style = getComputedStyle(document.documentElement)
  return Array.from({ length: count }, (_, i) =>
    style.getPropertyValue(`--polyrhythm-layer-${String(i + 1)}`).trim(),
  )
}

type Shape = { vertices: Point[]; color: string; edge: number; hitAt: number }

function draw(
  ctx: CanvasRenderingContext2D,
  size: number,
  shapes: Shape[],
  phase: number,
  now: number,
) {
  const unit = size / 100
  ctx.clearRect(0, 0, size, size)
  ctx.lineWidth = 2
  ctx.lineJoin = "round"

  for (const shape of shapes) {
    const scaled = shape.vertices.map((v) => ({ x: v.x * unit, y: v.y * unit }))

    ctx.strokeStyle = shape.color
    ctx.globalAlpha = 0.5
    ctx.beginPath()
    scaled.forEach((v, i) => {
      if (i === 0) ctx.moveTo(v.x, v.y)
      else ctx.lineTo(v.x, v.y)
    })
    ctx.closePath()
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.fillStyle = shape.color
    const hitAge = (now - shape.hitAt) / 1000
    scaled.forEach((v, i) => {
      // The corner the dot just reached flashes and shrinks back.
      const flash = i === shape.edge && hitAge < HIT_SECONDS ? 1 - hitAge / HIT_SECONDS : 0
      ctx.beginPath()
      ctx.arc(v.x, v.y, unit * (1.5 + 3 * flash), 0, 2 * Math.PI)
      ctx.fill()
    })

    const dot = dotOnPolygon(scaled, phase)
    ctx.beginPath()
    ctx.arc(dot.x, dot.y, unit * 2.5, 0, 2 * Math.PI)
    ctx.fill()
  }
}

/** One polygon per layer with a dot running round each; the dot reaches a corner exactly on its click. */
export function PolyrhythmCanvas({ parts, isPlaying, getPhase }: PolyrhythmCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Latest values for the long-lived frame loop.
  const getPhaseRef = useRef(getPhase)
  const shapesRef = useRef<Shape[]>([])

  useEffect(() => {
    getPhaseRef.current = getPhase
  }, [getPhase])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    // The picture is laid out on a 100 x 100 board, all shapes in the same circle.
    const center = { x: 50, y: 52 }
    const colors = readColors(parts.length)
    shapesRef.current = parts.map((sides, i) => ({
      vertices: polygonVertices(sides, center, 42),
      color: colors[i],
      edge: 0,
      hitAt: -Infinity,
    }))

    let frame = 0
    let size = 0
    const render = (phase: number) => {
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.scale(size / canvas.clientWidth, size / canvas.clientWidth)
      draw(context, canvas.clientWidth, shapesRef.current, phase, performance.now())
    }

    const resize = () => {
      size = Math.round(canvas.clientWidth * window.devicePixelRatio)
      canvas.width = size
      canvas.height = size
      render(isPlaying ? getPhaseRef.current() : 0)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    if (isPlaying) {
      const tick = () => {
        const phase = getPhaseRef.current()
        for (const shape of shapesRef.current) {
          const { edge } = dotOnPolygon(shape.vertices, phase)
          if (edge !== shape.edge) shape.hitAt = performance.now()
          shape.edge = edge
        }
        render(phase)
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [parts, isPlaying])

  return (
    <div
      role="img"
      aria-label={`${parts.join(" against ")}: a dot runs round each shape and clicks at every corner`}
      className="w-full max-w-xs"
    >
      <canvas ref={canvasRef} className="aspect-square w-full" />
    </div>
  )
}
