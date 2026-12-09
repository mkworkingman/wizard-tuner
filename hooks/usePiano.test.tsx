import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { FakePort } from "@/test-utils/fakeWebAudio"

const mocks = vi.hoisted(() => ({
  node: null as { port: unknown } | null,
  actions: {
    initAudio: vi.fn(() => Promise.resolve()),
    runAudio: vi.fn(() => Promise.resolve()),
    stopAudio: vi.fn(),
    suspendAudio: vi.fn(),
  },
}))

vi.mock("@/store/audio-engine", () => ({
  useAudioActions: () => mocks.actions,
  useAudioStatus: () => "success",
  useWorkletNode: () => mocks.node,
}))

import { usePiano } from "./usePiano"

let port: FakePort

beforeEach(() => {
  vi.clearAllMocks()
  port = new FakePort()
  mocks.node = { port }
})

describe("usePiano", () => {
  it("takes over the shared node in piano mode on every mount", () => {
    renderHook(() => usePiano())
    expect(port.postMessage).toHaveBeenCalledWith({ type: "SET_MODE", payload: "piano" })
  })

  it("resumes the context, then strikes the note at its frequency", async () => {
    const { result } = renderHook(() => usePiano())
    await result.current.playNote(69)

    expect(mocks.actions.runAudio).toHaveBeenCalled()
    expect(port.postMessage).toHaveBeenLastCalledWith({ type: "NOTE_ON", payload: { freq: 440 } })
  })

  it("lets the tab suspend when the notes die away", () => {
    renderHook(() => usePiano())
    port.receive({ type: "NOTES_DONE" })
    expect(mocks.actions.stopAudio).toHaveBeenCalled()
  })

  it("stops and suspends on leave, and plays nothing after", async () => {
    const { result, unmount } = renderHook(() => usePiano())
    unmount()

    expect(port.postMessage).toHaveBeenCalledWith({ type: "STOP" })
    expect(mocks.actions.suspendAudio).toHaveBeenCalled()
    expect(port.listenerCount("message")).toBe(0)

    port.postMessage.mockClear()
    await result.current.playNote(60)
    expect(port.postMessage).not.toHaveBeenCalled()
  })
})
