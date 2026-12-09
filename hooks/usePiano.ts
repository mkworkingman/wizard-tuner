import { useEffect, useRef } from "react"

import { midiToFrequency } from "@/lib/note"
import { useAudioActions, useAudioStatus, useWorkletNode } from "@/store/audio-engine"

/** Plays piano-like notes on the shared audio worklet (`piano` mode). */
export function usePiano() {
  const actions = useAudioActions()
  const status = useAudioStatus()
  const workletNode = useWorkletNode()
  const isMountedRef = useRef(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    void actions.initAudio()

    const port = workletNode?.port
    if (!port) return

    const handleMessage = (e: MessageEvent<{ type?: string }>) => {
      // The last note died away: let the tab suspend once the idle period passes.
      if (e.data.type === "NOTES_DONE") actions.stopAudio()
    }

    port.addEventListener("message", handleMessage)
    port.start()

    // The node is shared: take it over on every mount.
    port.postMessage({ type: "SET_MODE", payload: "piano" })

    return () => {
      port.postMessage({ type: "STOP" })
      actions.stopAudio()
      actions.suspendAudio()
      port.removeEventListener("message", handleMessage)
    }
  }, [actions, workletNode])

  const playNote = async (midi: number) => {
    await actions.runAudio()
    if (!isMountedRef.current) {
      // Left the page while resuming: runAudio set isRunning after our cleanup.
      actions.stopAudio()
      return
    }
    workletNode?.port.postMessage({ type: "NOTE_ON", payload: { freq: midiToFrequency(midi) } })
  }

  return {
    playNote,
    isReady: status === "success",
    hasFailed: status === "failure",
  }
}
