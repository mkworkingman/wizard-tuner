import { useCallback, useEffect, useRef, useState } from "react"

import { median } from "@/lib/median"
import { frequencyToNote, type Note } from "@/lib/note"
import {
  useAudioActions,
  useAudioContext,
  useAudioStatus,
  useWorkletNode,
} from "@/store/audio-engine"

const PITCH_CONFIG = {
  windowSize: 4096,
  hopMs: 50,
  gate: 0.005,
  clarity: 0.8,
  minFreq: 30,
  maxFreq: 1500,
}

// Readings the median runs over: 5 hops is 250ms, enough to drop a stray octave jump.
const SMOOTHING_READINGS = 5

export type TunerError = "microphone" | "detector"

export type TunerReading = Note & { freq: number }

type TunerMessage = { type?: string; payload?: { freq?: number } }

type Microphone = { stream: MediaStream; source: MediaStreamAudioSourceNode }

/** Feeds the microphone into the shared audio worklet and reports the detected note. */
export function useTuner() {
  const actions = useAudioActions()
  const status = useAudioStatus()
  const ctx = useAudioContext()
  const workletNode = useWorkletNode()
  const [isListening, setIsListening] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [isDetectorReady, setIsDetectorReady] = useState(false)
  const [reading, setReading] = useState<TunerReading | null>(null)
  const [error, setError] = useState<TunerError | null>(null)
  const microphoneRef = useRef<Microphone | null>(null)
  // Bumped by every stop and cleanup, so a start still awaiting the mic knows it is stale.
  const sessionRef = useRef(0)
  const recentRef = useRef<number[]>([])

  const release = useCallback(() => {
    sessionRef.current += 1
    recentRef.current = []
    const microphone = microphoneRef.current
    microphoneRef.current = null
    microphone?.source.disconnect()
    microphone?.stream.getTracks().forEach((track) => {
      track.stop()
    })
    workletNode?.port.postMessage({ type: "STOP" })
    actions.stopAudio()
    actions.suspendAudio()
    setIsListening(false)
    setIsStarting(false)
    setReading(null)
  }, [actions, workletNode])

  useEffect(() => {
    void actions.initAudio()

    const port = workletNode?.port
    if (!port) return

    let isActive = true

    const handleMessage = (e: MessageEvent<TunerMessage>) => {
      if (e.data.type === "WASM_READY") setIsDetectorReady(true)
      else if (e.data.type === "WASM_ERROR") {
        release()
        setIsDetectorReady(false)
        setError("detector")
      } else if (e.data.type === "PITCH") {
        // Silence and noise report 0: keep showing the last note.
        const freq = e.data.payload?.freq
        if (!freq) {
          // The next note must not be averaged with this one.
          recentRef.current = []
        } else if (microphoneRef.current) {
          recentRef.current = [...recentRef.current, freq].slice(-SMOOTHING_READINGS)
          const smoothed = median(recentRef.current)
          setReading({ ...frequencyToNote(smoothed), freq: smoothed })
        }
      }
    }

    port.addEventListener("message", handleMessage)
    port.start()

    // The node is shared: take it over with the full config on every mount.
    port.postMessage({ type: "SET_MODE", payload: "pitch" })
    port.postMessage({ type: "SET_PITCH_CONFIG", payload: PITCH_CONFIG })

    const loadDetector = async () => {
      try {
        const response = await fetch("/worklets/pitch-detector.wasm")
        if (!response.ok) throw new Error(`pitch detector: HTTP ${String(response.status)}`)
        const bytes = await response.arrayBuffer()
        if (isActive) port.postMessage({ type: "LOAD_WASM", payload: bytes }, [bytes])
      } catch (cause) {
        console.error(cause)
        if (isActive) setError("detector")
      }
    }
    void loadDetector()

    return () => {
      isActive = false
      release()
      port.removeEventListener("message", handleMessage)
      setIsDetectorReady(false)
      setError(null)
    }
  }, [actions, workletNode, release])

  const start = async () => {
    if (!ctx || !workletNode) return
    const session = ++sessionRef.current
    setIsStarting(true)
    setError(null)

    try {
      // Resume first, while still inside the click: the permission prompt can outlast it.
      await actions.runAudio()
      const stream = await navigator.mediaDevices.getUserMedia({
        // Voice processing distorts instrument pitch and fades out sustained notes.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      if (session !== sessionRef.current) {
        // Left the page while waiting: don't leave the mic on.
        stream.getTracks().forEach((track) => {
          track.stop()
        })
        actions.stopAudio()
        actions.suspendAudio()
        return
      }

      const source = ctx.createMediaStreamSource(stream)
      source.connect(workletNode)
      microphoneRef.current = { stream, source }
      // Unplugged or permission revoked.
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (session !== sessionRef.current) return
        release()
        setError("microphone")
      })
      workletNode.port.postMessage({ type: "START" })
      setIsStarting(false)
      setIsListening(true)
    } catch (cause) {
      console.error(cause)
      if (session !== sessionRef.current) return
      release()
      setError("microphone")
    }
  }

  return {
    start,
    stop: release,
    reading,
    error: status === "failure" ? ("detector" as const) : error,
    isListening: isListening && status === "success",
    isReady: status === "success" && isDetectorReady && !isStarting,
  }
}
