import { readFileSync } from "node:fs"
import path from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const SAMPLE_RATE = 48000
const QUANTUM = 128

type Message = { type: string; payload?: unknown; step?: number }
type Processor = {
  port: {
    postMessage: ReturnType<typeof vi.fn<(m: Message, transfer?: unknown[]) => void>>
    onmessage: (e: { data: unknown }) => void
  }
  process: (inputs: Float32Array[][], outputs: Float32Array[][]) => boolean
  grid: Record<string, number[]>
  totalSteps: number
  stepsPerBeat: number
  bpm: number
  mode: string
  isPlaying: boolean
  activeVoices: unknown[]
  currentStep: number
  pitchRingFill: number
  pitchConfig: Record<string, number>
  polyLastHits: number[]
}

let Ctor: new () => Processor

// The worklet is plain JS served raw, so run it the way the browser would: with the
// AudioWorkletGlobalScope globals stubbed, and read it back through registerProcessor.
function loadProcessor() {
  vi.stubGlobal("sampleRate", SAMPLE_RATE)
  vi.stubGlobal("currentTime", 0)
  vi.stubGlobal(
    "AudioWorkletProcessor",
    class {
      port = { postMessage: vi.fn(), onmessage: null }
    },
  )
  vi.stubGlobal("registerProcessor", (_name: string, cls: new () => Processor) => {
    Ctor = cls
  })
  const source = readFileSync(path.join(__dirname, "processor.js"), "utf8")
  // The worklet scope has no module system: evaluating the raw source is the faithful way to load it.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
  new Function(source)()
}

const ones = (n: number) => Array.from({ length: n }, () => 1)
const setTime = (t: number) => vi.stubGlobal("currentTime", t)

function send(proc: Processor, data: unknown) {
  proc.port.onmessage({ data })
}

const posted = (proc: Processor) => proc.port.postMessage.mock.calls.map((c) => c[0])
const ofType = (proc: Processor, type: string) => posted(proc).filter((m) => m.type === type)

function runQuantum(proc: Processor, input?: Float32Array) {
  const output = new Float32Array(QUANTUM)
  const result = proc.process(input ? [[input]] : [[]], [[output]])
  return { output, result }
}

function sequencer(proc: Processor, grid: Record<string, number[]>, bpm = 120, spb = 4) {
  send(proc, {
    type: "INIT_GRID",
    payload: { grid, gridLength: 16, stepsPerBeat: spb },
  })
  send(proc, { type: "SET_BPM", payload: bpm })
}

describe("audio processor", () => {
  let proc: Processor

  beforeEach(() => {
    loadProcessor()
    proc = new Ctor()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("posts READY once when created", () => {
    expect(ofType(proc, "READY")).toHaveLength(1)
  })

  describe("payload validation", () => {
    it("ignores malformed messages without throwing", () => {
      const bad = [
        null,
        undefined,
        42,
        "x",
        {},
        { type: "NOPE" },
        { type: "INIT_GRID" },
        { type: "INIT_GRID", payload: null },
        { type: "INIT_GRID", payload: { grid: null, gridLength: 16, stepsPerBeat: 4 } },
        { type: "INIT_GRID", payload: { grid: {}, gridLength: 0, stepsPerBeat: 4 } },
        { type: "INIT_GRID", payload: { grid: {}, gridLength: 1.5, stepsPerBeat: 4 } },
        { type: "INIT_GRID", payload: { grid: {}, gridLength: 16, stepsPerBeat: 0 } },
        { type: "UPDATE_GRID" },
        { type: "UPDATE_GRID", payload: { instrument: "kick", step: -1, value: 1 } },
        { type: "UPDATE_SPB", payload: "4" },
        { type: "SET_BPM", payload: NaN },
        { type: "SET_BPM", payload: -5 },
        { type: "SET_MODE", payload: "reverb" },
      ]
      for (const data of bad)
        expect(() => {
          send(proc, data)
        }).not.toThrow()
      expect(proc.mode).toBe("sequencer")
      expect(proc.bpm).toBe(120)
      expect(proc.totalSteps).toBe(0)
    })

    it("only accepts own instrument names, not inherited object keys", () => {
      send(proc, {
        type: "INIT_GRID",
        payload: {
          grid: { kick: [1], constructor: [1], toString: [1], __proto__: [1] },
          gridLength: 16,
          stepsPerBeat: 4,
        },
      })
      expect(Object.keys(proc.grid)).toEqual(["kick"])

      send(proc, { type: "UPDATE_GRID", payload: { instrument: "toString", step: 0, value: 1 } })
      send(proc, { type: "UPDATE_GRID", payload: { instrument: "constructor", step: 0, value: 1 } })
      expect(Object.keys(proc.grid)).toEqual(["kick"])

      send(proc, { type: "UPDATE_GRID", payload: { instrument: "snare", step: 3, value: 1 } })
      expect(proc.grid.snare[3]).toBe(1)
    })

    it("trims grid rows to gridLength", () => {
      send(proc, {
        type: "INIT_GRID",
        payload: { grid: { kick: ones(40) }, gridLength: 16, stepsPerBeat: 4 },
      })
      expect(proc.grid.kick).toHaveLength(16)
    })

    it("clamps bpm and rejects an absurd steps-per-beat so steps stay longer than a quantum", () => {
      send(proc, { type: "SET_BPM", payload: 1e9 })
      expect(proc.bpm).toBeLessThanOrEqual(400)

      send(proc, { type: "UPDATE_SPB", payload: 1e9 })
      expect(proc.stepsPerBeat).toBe(1)

      sequencer(proc, { kick: ones(16) }, 1e9, 1e9)
      send(proc, { type: "START" })
      runQuantum(proc)
      expect(ofType(proc, "TICK").length).toBeLessThanOrEqual(1)
    })
  })

  describe("sequencer", () => {
    it("ticks through the steps at the bpm and wraps around", () => {
      // 120 bpm, 4 steps per beat -> 6000 samples per step.
      sequencer(proc, { kick: [1, 0, 0, 0] })
      send(proc, {
        type: "INIT_GRID",
        payload: { grid: { kick: [1, 0, 0, 0] }, gridLength: 4, stepsPerBeat: 4 },
      })
      send(proc, { type: "SET_BPM", payload: 120 })
      send(proc, { type: "START" })

      const quantaForFiveSteps = Math.ceil((6000 * 4) / QUANTUM) + 1
      for (let i = 0; i < quantaForFiveSteps; i++) runQuantum(proc)

      const steps = ofType(proc, "TICK").map((m) => m.step)
      expect(steps).toEqual([0, 1, 2, 3, 0])
    })

    it("renders sound on an active step and stays silent otherwise", () => {
      sequencer(proc, { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] })
      send(proc, { type: "START" })
      expect(runQuantum(proc).output.some((s) => s !== 0)).toBe(true)

      // Move past the 100ms kick, still before step 1 (6000 samples).
      for (let i = 0; i < 40; i++) runQuantum(proc)
      expect(runQuantum(proc).output.every((s) => s === 0)).toBe(true)
    })

    it.each(["kick", "snare", "hats", "crash", "beep", "accent"])(
      "%s makes a finite sound that ends",
      (instrument) => {
        sequencer(proc, { [instrument]: [1] }, 40, 1)
        send(proc, { type: "START" })
        const first = runQuantum(proc).output
        expect(first.some((s) => s !== 0)).toBe(true)
        expect(first.every((s) => Math.abs(s) <= 1)).toBe(true)

        for (let i = 0; i < SAMPLE_RATE / QUANTUM; i++) runQuantum(proc)
        expect(proc.activeVoices).toHaveLength(0)
      },
    )

    it("does not tick before START or without a grid", () => {
      runQuantum(proc)
      sequencer(proc, { kick: [1] })
      runQuantum(proc)
      expect(ofType(proc, "TICK")).toHaveLength(0)

      const fresh = new Ctor()
      send(fresh, { type: "START" })
      runQuantum(fresh)
      expect(ofType(fresh, "TICK")).toHaveLength(0)
    })

    it("STOP rewinds to the first step and drops sounding voices", () => {
      sequencer(proc, { kick: ones(16) })
      send(proc, { type: "START" })
      for (let i = 0; i < 60; i++) runQuantum(proc)
      expect(proc.currentStep).toBeGreaterThan(0)

      send(proc, { type: "STOP" })
      expect(proc.isPlaying).toBe(false)
      expect(proc.currentStep).toBe(0)
      expect(proc.activeVoices).toHaveLength(0)
    })
  })

  describe("taking over the node", () => {
    it("INIT_GRID wipes what the previous tool left behind", () => {
      sequencer(proc, { kick: ones(16) }, 120, 4)
      send(proc, { type: "START" })
      for (let i = 0; i < 60; i++) runQuantum(proc)

      send(proc, {
        type: "INIT_GRID",
        payload: { grid: { beep: [1, 0] }, gridLength: 2, stepsPerBeat: 1 },
      })

      expect(proc.isPlaying).toBe(false)
      expect(proc.currentStep).toBe(0)
      expect(proc.activeVoices).toHaveLength(0)
      expect(proc.totalSteps).toBe(2)
      expect(proc.stepsPerBeat).toBe(1)
      expect(Object.keys(proc.grid)).toEqual(["beep"])
    })

    it("SET_MODE resets all sequencer and pitch state", () => {
      sequencer(proc, { kick: ones(16) })
      send(proc, { type: "START" })
      for (let i = 0; i < 60; i++) runQuantum(proc)

      send(proc, { type: "SET_MODE", payload: "pitch" })

      expect(proc.mode).toBe("pitch")
      expect(proc.isPlaying).toBe(false)
      expect(proc.grid).toEqual({})
      expect(proc.totalSteps).toBe(0)
      expect(proc.stepsPerBeat).toBe(1)
      expect(proc.currentStep).toBe(0)
      expect(proc.activeVoices).toHaveLength(0)
      expect(proc.pitchRingFill).toBe(0)
    })
  })

  describe("pitch mode", () => {
    const wasmBytes = () => {
      const file = readFileSync(path.join(__dirname, "pitch-detector.wasm"))
      return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
    }

    const sine =
      (freq: number, amplitude = 0.5) =>
      (i: number) =>
        amplitude * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE)

    // Feeds `seconds` of a signal through process(), one render quantum at a time.
    function feed(p: Processor, signal: (i: number) => number, seconds: number) {
      const quanta = Math.ceil((seconds * SAMPLE_RATE) / QUANTUM)
      for (let q = 0; q < quanta; q++) {
        const input = Float32Array.from({ length: QUANTUM }, (_, i) => signal(q * QUANTUM + i))
        expect(runQuantum(p, input).output.every((s) => s === 0)).toBe(true) // no mic echo
      }
    }

    const lastPitch = (p: Processor) =>
      ofType(p, "PITCH").at(-1)?.payload as { freq: number; clarity: number; rms: number }

    async function loadWasm(p: Processor) {
      send(p, { type: "LOAD_WASM", payload: wasmBytes() })
      await vi.waitFor(() => {
        expect(ofType(p, "WASM_READY")).toHaveLength(1)
      })
    }

    it("SET_PITCH_CONFIG enters pitch mode and ignores invalid fields", () => {
      send(proc, {
        type: "SET_PITCH_CONFIG",
        payload: { windowSize: 3000, hopMs: -1, gate: 2, clarity: "x", minFreq: 90, maxFreq: 50 },
      })
      expect(proc.mode).toBe("pitch")
      expect(proc.pitchConfig).toMatchObject({ windowSize: 4096, hopMs: 50, gate: 0.01 })
      expect(proc.pitchConfig.minFreq).toBeLessThan(proc.pitchConfig.maxFreq)

      send(proc, { type: "SET_PITCH_CONFIG", payload: { windowSize: 8192, minFreq: 28 } })
      expect(proc.pitchConfig).toMatchObject({ windowSize: 8192, minFreq: 28 })

      for (const bad of [null, 5, "x", { type: "LOAD_WASM" }])
        expect(() => {
          send(proc, { type: "SET_PITCH_CONFIG", payload: bad })
          send(proc, { type: "LOAD_WASM", payload: bad })
        }).not.toThrow()
    })

    it("reports a PITCH with the right frequency from a real sine, and keeps output silent", async () => {
      await loadWasm(proc)
      send(proc, {
        type: "SET_PITCH_CONFIG",
        payload: { windowSize: 4096, minFreq: 60, maxFreq: 400 },
      })
      send(proc, { type: "START" })
      feed(proc, sine(110), 0.5)

      const { freq, clarity, rms } = lastPitch(proc)
      expect(freq).toBeCloseTo(110, 0)
      expect(clarity).toBeGreaterThan(0.8)
      expect(rms).toBeGreaterThan(0.3)
    })

    it("reports freq 0 below the noise gate and outside the instrument range", async () => {
      await loadWasm(proc)
      send(proc, { type: "SET_PITCH_CONFIG", payload: { windowSize: 4096, gate: 0.1 } })
      send(proc, { type: "START" })

      feed(proc, sine(110, 0.05), 0.3) // rms 0.035 < gate
      expect(lastPitch(proc).freq).toBe(0)

      send(proc, { type: "SET_PITCH_CONFIG", payload: { gate: 0.01, minFreq: 200, maxFreq: 400 } })
      feed(proc, sine(110), 0.3) // detected 110 Hz is below minFreq
      expect(lastPitch(proc).freq).toBe(0)
    })

    it("keeps the loaded detector across mode switches and answers a repeat LOAD_WASM", async () => {
      await loadWasm(proc)
      send(proc, { type: "SET_MODE", payload: "sequencer" })
      send(proc, { type: "SET_MODE", payload: "pitch" })
      send(proc, { type: "LOAD_WASM" })
      expect(ofType(proc, "WASM_READY")).toHaveLength(2)
    })

    it("posts WASM_ERROR for bytes that are not a wasm module, and still reports level", async () => {
      send(proc, { type: "LOAD_WASM", payload: new ArrayBuffer(16) })
      await vi.waitFor(() => {
        expect(ofType(proc, "WASM_ERROR")).toHaveLength(1)
      })

      send(proc, { type: "SET_PITCH_CONFIG", payload: { windowSize: 1024 } })
      send(proc, { type: "START" })
      feed(proc, sine(110), 0.2)
      expect(lastPitch(proc)).toMatchObject({ freq: 0 })
      expect(lastPitch(proc).rms).toBeGreaterThan(0.3)
    })

    it("survives a quantum with no input connected", () => {
      send(proc, { type: "SET_MODE", payload: "pitch" })
      send(proc, { type: "START" })
      expect(() => runQuantum(proc)).not.toThrow()
    })
  })

  describe("process()", () => {
    it("always returns true", () => {
      expect(runQuantum(proc).result).toBe(true)
      sequencer(proc, { kick: [1] })
      send(proc, { type: "START" })
      expect(runQuantum(proc).result).toBe(true)
      send(proc, { type: "SET_MODE", payload: "pitch" })
      send(proc, { type: "START" })
      expect(runQuantum(proc).result).toBe(true)
    })
  })

  describe("idle auto-suspend", () => {
    it("posts AUTO_SUSPEND once per idle period", () => {
      send(proc, { type: "STOP" })

      setTime(4)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(0)

      setTime(6)
      runQuantum(proc)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(1)
    })

    it("never fires while playing and re-arms after the next STOP", () => {
      send(proc, { type: "STOP" })
      setTime(6)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(1)

      send(proc, { type: "START" })
      setTime(100)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(1)

      send(proc, { type: "STOP" })
      setTime(104)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(1)
      setTime(106)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(2)
    })
  })

  describe("piano mode", () => {
    const peak = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0)

    it("renders a bounded, audible note and reports when it has died away", () => {
      send(proc, { type: "SET_MODE", payload: "piano" })
      send(proc, { type: "NOTE_ON", payload: { freq: 261.63 } })

      let loudest = 0
      let quanta = 0
      while (ofType(proc, "NOTES_DONE").length === 0 && quanta < 5000) {
        loudest = Math.max(loudest, peak(runQuantum(proc).output))
        quanta++
      }

      expect(loudest).toBeGreaterThan(0.05)
      expect(loudest).toBeLessThanOrEqual(1)
      expect(ofType(proc, "NOTES_DONE")).toHaveLength(1)
      expect(proc.isPlaying).toBe(false)
    })

    it("ignores NOTE_ON outside piano mode and invalid frequencies", () => {
      send(proc, { type: "NOTE_ON", payload: { freq: 440 } })
      expect(proc.isPlaying).toBe(false)

      send(proc, { type: "SET_MODE", payload: "piano" })
      for (const payload of [null, {}, { freq: "440" }, { freq: NaN }, { freq: 5 }, { freq: 1e6 }])
        send(proc, { type: "NOTE_ON", payload })
      expect(proc.isPlaying).toBe(false)
    })

    it("STOP silences sounding notes and auto-suspends once idle", () => {
      send(proc, { type: "SET_MODE", payload: "piano" })
      send(proc, { type: "NOTE_ON", payload: { freq: 440 } })
      runQuantum(proc)
      send(proc, { type: "STOP" })
      expect(peak(runQuantum(proc).output)).toBe(0)

      setTime(6)
      runQuantum(proc)
      expect(ofType(proc, "AUTO_SUSPEND")).toHaveLength(1)
    })
  })

  describe("polyrhythm mode", () => {
    it("clicks every layer evenly, all together at the start, with a TICK per beat", () => {
      send(proc, { type: "INIT_POLYRHYTHM", payload: { parts: [4, 3, 10], cycleBeats: 4 } })
      send(proc, { type: "SET_BPM", payload: 120 })
      send(proc, { type: "START" })
      expect(proc.mode).toBe("polyrhythm")

      // One lap at 120 bpm is 2 s: 750 quanta of 128 samples at 48 kHz.
      const clicks = [0, 0, 0]
      let previous = [...proc.polyLastHits]
      let loudest = 0
      for (let quantum = 0; quantum < 750; quantum++) {
        const { output } = runQuantum(proc)
        loudest = Math.max(loudest, ...output.map(Math.abs))
        proc.polyLastHits.forEach((hit, layer) => {
          if (hit !== previous[layer]) clicks[layer]++
        })
        previous = [...proc.polyLastHits]
      }

      expect(clicks).toEqual([4, 3, 10])
      expect(ofType(proc, "TICK").map((m) => m.step)).toEqual([0, 1, 2, 3])
      expect(loudest).toBeGreaterThan(0.05)
      expect(loudest).toBeLessThanOrEqual(1)
    })

    it("ignores a malformed INIT_POLYRHYTHM", () => {
      for (const payload of [
        null,
        {},
        { parts: [], cycleBeats: 4 },
        { parts: [4, 0], cycleBeats: 4 },
        { parts: [4, 2.5], cycleBeats: 4 },
        { parts: [4, 33], cycleBeats: 4 },
        { parts: Array.from({ length: 11 }, () => 2), cycleBeats: 4 },
        { parts: [4, 3], cycleBeats: 0 },
        { parts: [4, 3] },
      ])
        send(proc, { type: "INIT_POLYRHYTHM", payload })
      expect(proc.mode).toBe("sequencer")
    })

    it("STOP starts the lap over", () => {
      send(proc, { type: "INIT_POLYRHYTHM", payload: { parts: [4, 3], cycleBeats: 4 } })
      send(proc, { type: "START" })
      for (let quantum = 0; quantum < 100; quantum++) runQuantum(proc)
      send(proc, { type: "STOP" })
      expect(proc.polyLastHits).toEqual([-1, -1])
    })
  })
})
