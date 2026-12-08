import { useEffect, useRef, useState } from "react"

import { parseBeatPattern } from "@/lib/beat-pattern"
import { useAudioActions, useAudioStatus, useWorkletNode } from "@/store/audio-engine"

export type BeatGrid = Record<string, number[]>

export const INITIAL_GRID: BeatGrid = {
  kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  hats: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  crash: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}
const GRID_LENGTH = 16
export const MIN_BPM = 40
export const MAX_BPM = 240
export const INITIAL_BPM = 120
const STEPS_PER_BEAT = 4
export const STORAGE_KEY = "wizard-tuner:beat-pattern"

// Storage can be blocked or full: the beat machine then just forgets the pattern.
function loadPattern() {
  try {
    return parseBeatPattern(localStorage.getItem(STORAGE_KEY), INITIAL_GRID, MIN_BPM, MAX_BPM)
  } catch {
    return null
  }
}

function savePattern(grid: BeatGrid, bpm: number) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ grid, bpm }))
  } catch {
    // Nothing to do.
  }
}

/**
 * Drives the beat machine on the shared audio worklet. The playing step is
 * marked with `data-active` straight on the DOM (no React re-render per tick),
 * on the child of `stepIndicatorRef` whose `data-step` matches.
 */
export function useBeatMachine() {
  const actions = useAudioActions()
  const status = useAudioStatus()
  const workletNode = useWorkletNode()
  const [isPlaying, setIsPlaying] = useState(false)
  const [bpm, setBpmState] = useState(INITIAL_BPM)
  const [grid, setGrid] = useState<BeatGrid>(INITIAL_GRID)
  // Latest grid for the mount effect, so INIT_GRID carries edits without re-running on each toggle.
  const gridRef = useRef(grid)
  const bpmRef = useRef(bpm)
  const currentStepRef = useRef(0)
  const stepIndicatorRef = useRef<HTMLDivElement>(null)
  const isMountedRef = useRef(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Read after mount, so the server and first client render match. Declared before the effect
  // below, which sends these refs to the worklet.
  useEffect(() => {
    const saved = loadPattern()
    if (!saved) return
    gridRef.current = saved.grid
    bpmRef.current = saved.bpm
    // One-time read of browser storage, which does not exist during the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGrid(saved.grid)
    setBpmState(saved.bpm)
  }, [])

  useEffect(() => {
    void actions.initAudio()

    const port = workletNode?.port
    if (!port) return

    const indicator = stepIndicatorRef.current
    const setActive = (step: number, active: boolean) => {
      // One cell per instrument row shares each step: mark the whole column.
      indicator?.querySelectorAll(`[data-step="${String(step)}"]`).forEach((cell) => {
        if (active) cell.setAttribute("data-active", "")
        else cell.removeAttribute("data-active")
      })
    }

    const handleMessage = (e: MessageEvent<{ type?: string; step?: number }>) => {
      if (e.data.type !== "TICK" || typeof e.data.step !== "number") return
      setActive(currentStepRef.current, false)
      setActive(e.data.step, true)
      currentStepRef.current = e.data.step
    }

    port.addEventListener("message", handleMessage)
    port.start()

    // The node is shared and READY fires once per tab: send the full config
    // on every mount, the processor may still hold another tool's state.
    port.postMessage({
      type: "INIT_GRID",
      payload: { grid: gridRef.current, gridLength: GRID_LENGTH, stepsPerBeat: STEPS_PER_BEAT },
    })
    port.postMessage({ type: "SET_BPM", payload: bpmRef.current })

    return () => {
      port.postMessage({ type: "STOP" })
      actions.stopAudio()
      actions.suspendAudio()
      port.removeEventListener("message", handleMessage)
      setActive(currentStepRef.current, false)
      currentStepRef.current = 0
      // With cacheComponents a hidden page keeps its state while effects are cleaned up:
      // the audio just stopped, so the button must go back to Start.
      setIsPlaying(false)
    }
  }, [actions, workletNode])

  const toggleStep = (instrument: string, step: number) => {
    const row = gridRef.current[instrument] as number[] | undefined
    if (!row) return
    const value = row[step] ? 0 : 1
    const next = { ...gridRef.current, [instrument]: row.map((v, i) => (i === step ? value : v)) }
    gridRef.current = next
    setGrid(next)
    savePattern(next, bpmRef.current)
    workletNode?.port.postMessage({ type: "UPDATE_GRID", payload: { instrument, step, value } })
  }

  const setBpm = (value: number) => {
    if (!Number.isFinite(value)) return
    const next = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)))
    bpmRef.current = next
    setBpmState(next)
    savePattern(gridRef.current, next)
    workletNode?.port.postMessage({ type: "SET_BPM", payload: next })
  }

  const startAudio = async () => {
    await actions.runAudio()
    if (!isMountedRef.current) {
      // Left the page while resuming: runAudio set isRunning after our cleanup.
      actions.stopAudio()
      return
    }
    workletNode?.port.postMessage({ type: "START" })
    setIsPlaying(true)
  }

  const stopAudio = () => {
    actions.stopAudio()
    workletNode?.port.postMessage({ type: "STOP" })
    setIsPlaying(false)
  }

  return {
    startAudio,
    stopAudio,
    toggleStep,
    setBpm,
    bpm,
    stepIndicatorRef,
    isPlaying: isPlaying && status === "success",
    isReady: status === "success",
    hasFailed: status === "failure",
    grid,
  }
}
