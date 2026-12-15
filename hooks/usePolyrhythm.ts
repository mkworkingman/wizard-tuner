import { useCallback, useEffect, useRef, useState } from "react"

import { INITIAL_BPM, MAX_BPM, MIN_BPM } from "@/hooks/useBeatMachine"
import { CYCLE_BEATS, lapPhase } from "@/lib/polyrhythm"
import {
  useAudioActions,
  useAudioContext,
  useAudioStatus,
  useWorkletNode,
} from "@/store/audio-engine"

const polyrhythmMessage = (parts: number[]) => ({
  type: "INIT_POLYRHYTHM",
  payload: { parts, cycleBeats: CYCLE_BEATS },
})

/**
 * Plays a polyrhythm (one layer per entry of `parts`, each clicking that many times per lap) on the
 * shared audio worklet and tells the picture where in the lap it is. The worklet owns the timing and
 * ticks once per beat; `getPhase` only interpolates between its TICKs with the audio clock, so the
 * dots and the clicks cannot drift apart.
 */
export function usePolyrhythm(parts: number[]) {
  const actions = useAudioActions()
  const status = useAudioStatus()
  const ctx = useAudioContext()
  const workletNode = useWorkletNode()
  const [isPlaying, setIsPlaying] = useState(false)
  const [bpm, setBpmState] = useState(INITIAL_BPM)
  const bpmRef = useRef(bpm)
  const partsRef = useRef(parts)
  const isMountedRef = useRef(false)
  const isPlayingRef = useRef(false)
  // The last TICK: which step, and what the audio clock read when it arrived.
  const tickRef = useRef<{ step: number; time: number } | null>(null)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    void actions.initAudio()

    const port = workletNode?.port
    if (!port || !ctx) return

    const handleMessage = (e: MessageEvent<{ type?: string; step?: number }>) => {
      if (e.data.type !== "TICK" || typeof e.data.step !== "number") return
      tickRef.current = { step: e.data.step, time: ctx.currentTime }
    }

    port.addEventListener("message", handleMessage)
    port.start()

    // The node is shared: send the full config on every mount.
    port.postMessage(polyrhythmMessage(partsRef.current))
    port.postMessage({ type: "SET_BPM", payload: bpmRef.current })

    return () => {
      port.postMessage({ type: "STOP" })
      actions.stopAudio()
      actions.suspendAudio()
      port.removeEventListener("message", handleMessage)
      tickRef.current = null
      isPlayingRef.current = false
      setIsPlaying(false)
    }
  }, [actions, ctx, workletNode])

  // New layers are a new setup, which also stops the processor: a playing one starts over.
  useEffect(() => {
    partsRef.current = parts
    tickRef.current = null
    workletNode?.port.postMessage(polyrhythmMessage(parts))
    if (isPlayingRef.current) workletNode?.port.postMessage({ type: "START" })
  }, [parts, workletNode])

  const setBpm = (value: number) => {
    if (!Number.isFinite(value)) return
    const next = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)))
    bpmRef.current = next
    setBpmState(next)
    workletNode?.port.postMessage({ type: "SET_BPM", payload: next })
  }

  const startAudio = async () => {
    await actions.runAudio()
    if (!isMountedRef.current) {
      actions.stopAudio()
      return
    }
    tickRef.current = null
    workletNode?.port.postMessage({ type: "START" })
    isPlayingRef.current = true
    setIsPlaying(true)
  }

  const stopAudio = () => {
    actions.stopAudio()
    workletNode?.port.postMessage({ type: "STOP" })
    tickRef.current = null
    isPlayingRef.current = false
    setIsPlaying(false)
  }

  /** Lap progress 0..1, read once per animation frame. 0 until the first click has played. */
  const getPhase = useCallback(() => {
    const tick = tickRef.current
    if (!tick || !ctx) return 0
    // The worklet ticks once per beat, so a step is a beat.
    const beatSeconds = 60 / bpmRef.current
    // Show a click when it is heard, not when the worklet rendered it.
    const latency = ctx.outputLatency || ctx.baseLatency
    return lapPhase(tick.step, ctx.currentTime - tick.time - latency, beatSeconds, CYCLE_BEATS)
  }, [ctx])

  return {
    startAudio,
    stopAudio,
    setBpm,
    getPhase,
    bpm,
    isPlaying: isPlaying && status === "success",
    isReady: status === "success",
    hasFailed: status === "failure",
  }
}
