import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FakePort } from "@/test-utils/fakeWebAudio"

const mocks = vi.hoisted(() => ({
  node: null as { port: unknown } | null,
  ctx: {},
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
  useAudioContext: () => mocks.ctx,
  useWorkletNode: () => mocks.node,
}))

import { useTuner } from "./useTuner"

let port: FakePort
const source = { connect: vi.fn(), disconnect: vi.fn() }
const track = { stop: vi.fn(), addEventListener: vi.fn() }
const stream = { getTracks: () => [track], getAudioTracks: () => [track] }
const getUserMedia = vi.fn()

const types = () => port.postMessage.mock.calls.map((c) => (c[0] as { type: string }).type)

beforeEach(() => {
  vi.clearAllMocks()
  port = new FakePort()
  mocks.node = { port }
  mocks.ctx = { createMediaStreamSource: () => source }
  getUserMedia.mockResolvedValue(stream)
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } })
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(new ArrayBuffer(8)))),
  )
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("useTuner", () => {
  it("takes over the node, loads the detector and is ready once it reports back", async () => {
    const { result } = renderHook(() => useTuner())

    await vi.waitFor(() => {
      expect(types()).toEqual(["SET_MODE", "SET_PITCH_CONFIG", "LOAD_WASM"])
    })
    expect(result.current.isReady).toBe(false)

    act(() => {
      port.receive({ type: "WASM_READY" })
    })
    expect(result.current.isReady).toBe(true)
  })

  it("connects the mic, reports the note and holds it through silence", async () => {
    const { result } = renderHook(() => useTuner())

    await act(() => result.current.start())
    expect(source.connect).toHaveBeenCalledWith(mocks.node)
    expect(types()).toContain("START")

    act(() => {
      port.receive({ type: "PITCH", payload: { freq: 440 } })
      port.receive({ type: "PITCH", payload: { freq: 0 } })
    })
    expect(result.current.reading).toMatchObject({ name: "A", octave: 4, cents: 0 })

    act(() => {
      result.current.stop()
    })
    expect(source.disconnect).toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalled()
    expect(result.current.reading).toBeNull()
    expect(result.current.isListening).toBe(false)
  })

  it("drops a stray octave jump but follows a new note after silence at once", async () => {
    const { result } = renderHook(() => useTuner())
    await act(() => result.current.start())
    const hear = (...freqs: number[]) => {
      act(() => {
        for (const freq of freqs) port.receive({ type: "PITCH", payload: { freq } })
      })
    }

    hear(440, 440, 880)
    expect(result.current.reading?.freq).toBe(440)

    hear(0, 220)
    expect(result.current.reading?.freq).toBe(220)
  })

  it("releases the mic and the engine on unmount", async () => {
    const { result, unmount } = renderHook(() => useTuner())
    await act(() => result.current.start())

    unmount()

    expect(track.stop).toHaveBeenCalled()
    expect(types().at(-1)).toBe("STOP")
    expect(mocks.actions.suspendAudio).toHaveBeenCalled()
    expect(port.listenerCount("message")).toBe(0)
  })

  it("stops a mic that is granted after the page was left", async () => {
    let grant: (value: unknown) => void = vi.fn()
    getUserMedia.mockReturnValue(
      new Promise((resolve) => {
        grant = resolve
      }),
    )
    const { result, unmount } = renderHook(() => useTuner())
    let pending: Promise<void> = Promise.resolve()
    await act(async () => {
      pending = result.current.start()
      await Promise.resolve()
    })
    unmount()

    await act(async () => {
      grant(stream)
      await pending
    })

    expect(track.stop).toHaveBeenCalled()
    expect(source.connect).not.toHaveBeenCalled()
    expect(types()).not.toContain("START")
  })

  it("reports a denied microphone and stops the engine", async () => {
    getUserMedia.mockRejectedValue(new Error("NotAllowedError"))
    const { result } = renderHook(() => useTuner())

    await act(() => result.current.start())

    expect(result.current.error).toBe("microphone")
    expect(result.current.isListening).toBe(false)
    expect(mocks.actions.stopAudio).toHaveBeenCalled()
  })
})
