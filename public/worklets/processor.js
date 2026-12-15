// One processor for every tool. A tool picks its DSP with a mode:
//   'sequencer' - beat machine / metronome: renders drums and clicks from a step grid
//   'pitch'     - tuner: runs the WASM McLeod detector on the mic input, off the main thread
//   'piano'     - ear training: plays piano-like notes on request
//   'polyrhythm' - polyrhythm: layer i clicks parts[i] times, evenly, per cycle of cycleBeats beats
//
// Messages in:
//   { type: 'SET_MODE', payload: 'sequencer' | 'pitch' | 'piano' | 'polyrhythm' }   resets all state
//   { type: 'INIT_GRID', payload: { grid, gridLength, stepsPerBeat } }  (enters 'sequencer')
//   { type: 'INIT_POLYRHYTHM', payload: { parts: number[], cycleBeats } }  (enters 'polyrhythm';
//                                                 1..10 layers of 1..32 clicks, cycleBeats 1..16)
//   { type: 'UPDATE_GRID', payload: { instrument, step, value } }
//   { type: 'UPDATE_SPB', payload: number }
//   { type: 'SET_BPM', payload: number }
//   { type: 'LOAD_WASM', payload: ArrayBuffer }   pitch detector bytes (/worklets/pitch-detector.wasm)
//   { type: 'SET_PITCH_CONFIG', payload: { windowSize, hopMs, gate, clarity, minFreq, maxFreq } }
//                                                 (enters 'pitch'; every field optional, invalid ones ignored)
//   { type: 'NOTE_ON', payload: { freq } }        piano only: strikes a note (freq 20..5000 Hz); needs no START
//   { type: 'START' } / { type: 'STOP' }          sequencer and pitch (STOP also silences piano)
//
// Messages out:
//   { type: 'READY' }                        once per tab
//   { type: 'TICK', step }                   sequencer; polyrhythm (step = the beat within the cycle)
//   { type: 'WASM_READY' } / { type: 'WASM_ERROR' }  after LOAD_WASM (WASM_READY repeats if already loaded)
//   { type: 'PITCH', payload: { freq, clarity, rms } }  pitch; freq is 0 when gated or nothing confident
//   { type: 'NOTES_DONE' }                   piano: the last note has died away
//   { type: 'AUTO_SUSPEND' }                 once per idle period
//
// Pitch config: windowSize is a power of two 256..8192 (samples analysed per detection), hopMs
// how often to detect, gate the RMS level below which input counts as silence, clarity the McLeod
// confidence needed (0..1), minFreq/maxFreq the accepted range in Hz.

const IDLE_SUSPEND_SECONDS = 5

// Pitch mode. The ring holds the newest samples; a detection reads the last windowSize of them.
const PITCH_RING_SIZE = 8192
const PITCH_WINDOW_SIZES = [256, 512, 1024, 2048, 4096, 8192]
const DEFAULT_PITCH_CONFIG = {
  windowSize: 4096,
  hopMs: 50,
  gate: 0.01,
  clarity: 0.8,
  minFreq: 30,
  maxFreq: 1500,
}

// Piano mode. A note is a few partials, each two slightly detuned "strings" (the slow beating of
// a real piano), stretched a little sharp (inharmonicity), with the high partials dying first.
// A short burst of low-passed noise is the hammer.
const PIANO_MAX_VOICES = 12
const PIANO_MAX_PARTIALS = 10
const PIANO_INHARMONICITY = 0.0004
const PIANO_DETUNE = 0.0008
const PIANO_GAIN = 0.1
const PIANO_ATTACK_SECONDS = 0.004
const PIANO_HAMMER_SECONDS = 0.02
const PIANO_RELEASE_SECONDS = 0.1
const TWO_PI = 2 * Math.PI

// Builds one note. Allocates, so it only runs when a note starts, never per sample.
function createPianoVoice(freq) {
  // Low notes ring longer than high ones.
  const tau = Math.min(2.2, Math.max(0.6, 1.8 * Math.sqrt(261.63 / freq)))
  // By then the envelope is under 1%; the release below hides the rest.
  const length = Math.round(tau * 5 * sampleRate)

  const phases = new Float64Array(PIANO_MAX_PARTIALS * 2)
  const steps = new Float64Array(PIANO_MAX_PARTIALS * 2)
  const amps = new Float64Array(PIANO_MAX_PARTIALS)
  const decays = new Float64Array(PIANO_MAX_PARTIALS)

  let count = 0
  for (let n = 1; n <= PIANO_MAX_PARTIALS; n++) {
    const partialFreq = n * freq * Math.sqrt(1 + PIANO_INHARMONICITY * n * n)
    if (partialFreq > sampleRate * 0.45) break
    steps[count * 2] = (TWO_PI * partialFreq) / sampleRate
    steps[count * 2 + 1] = (TWO_PI * partialFreq * (1 + PIANO_DETUNE)) / sampleRate
    // Hammer strikes a seventh of the way along the string, which weakens every 7th partial.
    amps[count] = (0.15 + Math.abs(Math.sin((n * Math.PI) / 7))) / n ** 1.1
    decays[count] = Math.exp(-1 / (sampleRate * (tau / (1 + 0.6 * (n - 1)))))
    count++
  }

  return {
    length,
    elapsed: 0,
    count,
    phases,
    steps,
    amps,
    decays,
    // Fast then slow: a piano drops quickly after the strike, then rings on.
    fast: 1,
    slow: 1,
    fastDecay: Math.exp(-1 / (sampleRate * 0.25)),
    slowDecay: Math.exp(-1 / (sampleRate * tau)),
    hammer: 0,
    lastHammer: 0,
  }
}

// One sample of a piano voice. Allocation free.
function renderPianoVoice(voice) {
  const { count, phases, steps, amps, decays } = voice

  let sum = 0
  for (let k = 0; k < count; k++) {
    sum += amps[k] * (Math.sin(phases[2 * k]) + Math.sin(phases[2 * k + 1]))
    phases[2 * k] += steps[2 * k]
    phases[2 * k + 1] += steps[2 * k + 1]
    amps[k] *= decays[k]
  }

  voice.fast *= voice.fastDecay
  voice.slow *= voice.slowDecay
  const envelope = 0.55 * voice.fast + 0.45 * voice.slow
  const attack = Math.min(1, voice.elapsed / (PIANO_ATTACK_SECONDS * sampleRate))
  const release = Math.min(1, (voice.length - voice.elapsed) / (PIANO_RELEASE_SECONDS * sampleRate))

  let hammer = 0
  const hammerLength = PIANO_HAMMER_SECONDS * sampleRate
  if (voice.elapsed < hammerLength) {
    // One-pole low-pass on noise: a dull thud rather than a hiss.
    voice.lastHammer += 0.15 * (Math.random() * 2 - 1 - voice.lastHammer)
    hammer = voice.lastHammer * (1 - voice.elapsed / hammerLength) * 0.6
  }

  return (sum * envelope * attack * release + hammer) * PIANO_GAIN
}

// kick: sine sweeping down from `freq` to `endFreq`. snare: noise over a tone. noise: high-passed
// noise (hats, crash). square: the plain click used by the metronome sounds. Durations in seconds.
const INSTRUMENT_CONFIG = {
  kick: { kind: "kick", freq: 150, endFreq: 50, gain: 0.8, duration: 0.1 },
  snare: { kind: "snare", freq: 180, gain: 0.4, duration: 0.12 },
  hats: { kind: "noise", gain: 0.15, duration: 0.04 },
  crash: { kind: "noise", gain: 0.2, duration: 0.6 },
  beep: { kind: "square", freq: 440, gain: 0.1, duration: 0.04 },
  accent: { kind: "square", freq: 880, gain: 0.1, duration: 0.04 },
}

// One sample of a voice, advancing its oscillator and filter state. Allocation free.
function renderVoice(voice) {
  const { kind, freq, endFreq, gain } = voice.config
  const progress = voice.elapsed / voice.length
  const decay = 1 - progress

  if (kind === "square") {
    const t = voice.elapsed / sampleRate
    return Math.sign(Math.sin(2 * Math.PI * freq * t)) * decay * gain
  }

  if (kind === "kick") {
    voice.phase += (2 * Math.PI * (endFreq + (freq - endFreq) * decay ** 4)) / sampleRate
    return Math.sin(voice.phase) * decay * decay * gain
  }

  const noise = Math.random() * 2 - 1
  // First difference: a cheap high-pass.
  const bright = (noise - voice.lastNoise) / 2
  voice.lastNoise = noise

  if (kind === "snare") {
    voice.phase += (2 * Math.PI * freq) / sampleRate
    return (noise * 0.7 + Math.sin(voice.phase) * 0.3) * decay * decay * gain
  }

  return bright * decay * decay * gain
}

// Polyrhythm layers: one plain click each, every layer at its own pitch (Hz). The first two match
// the metronome's beep and accent.
const POLY_LAYER_FREQS = [440, 880, 660, 550, 770, 990, 600, 1100, 500, 1320]
const POLY_CONFIGS = POLY_LAYER_FREQS.map((freq) => ({
  kind: "square",
  freq,
  gain: 0.1,
  duration: 0.04,
}))
const POLY_MAX_LAYERS = POLY_LAYER_FREQS.length
const POLY_MAX_PART = 32
const POLY_MAX_CYCLE_BEATS = 16

// Upper bounds: a huge bpm or steps-per-beat makes a step shorter than one
// sample, and then TICK is posted for every sample and floods the port.
const MAX_BPM = 400
const MAX_STEPS_PER_BEAT = 32

const isPositiveNumber = (n) => typeof n === "number" && Number.isFinite(n) && n > 0
const isStepsPerBeat = (n) => Number.isInteger(n) && n > 0 && n <= MAX_STEPS_PER_BEAT
const isInstrument = (name) => Object.hasOwn(INSTRUMENT_CONFIG, name)
const isStepIndex = (n, length) => Number.isInteger(n) && n >= 0 && n < length
const isNumberBetween = (n, min, max) =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max

// The compiled detector was built with wasm-bindgen but is driven by hand: the worklet scope has
// no TextDecoder/fetch/import.meta, which the generated JS glue needs. Imports are matched by
// name fragment because wasm-bindgen puts a hash in the throw import's name.
async function instantiatePitchWasm(bytes) {
  const compiled = await WebAssembly.compile(bytes)
  let wasm = null
  const imports = {}
  for (const { module: ns, name, kind } of WebAssembly.Module.imports(compiled)) {
    if (kind !== "function") throw new Error("unexpected wasm import " + name)
    imports[ns] ??= {}
    if (name.includes("throw")) {
      imports[ns][name] = () => {
        throw new Error("pitch wasm panicked")
      }
    } else if (name.includes("init_externref_table")) {
      imports[ns][name] = () => {
        const table = wasm.__wbindgen_externrefs
        const offset = table.grow(4)
        table.set(0, undefined)
        table.set(offset, undefined)
        table.set(offset + 1, null)
        table.set(offset + 2, true)
        table.set(offset + 3, false)
      }
    } else {
      throw new Error("unexpected wasm import " + name)
    }
  }
  const instance = await WebAssembly.instantiate(compiled, imports)
  wasm = instance.exports
  wasm.__wbindgen_start()
  return wasm
}

class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.pitchRing = new Float32Array(PITCH_RING_SIZE)
    this.bpm = 120

    // The detector outlives mode switches: it is loaded once per tab.
    this.wasm = null
    this.tuner = 0
    this.wasmLoading = false

    this.enterMode("sequencer")

    this.port.onmessage = (e) => this.handleMessage(e.data)
    this.port.postMessage({ type: "READY" })
  }

  // Wipes everything the previous tool left behind. bpm survives: every
  // tool re-sends it with its config anyway.
  enterMode(mode) {
    this.mode = mode
    this.isPlaying = false
    this.lastActiveTime = null
    this.idleReported = false

    // sequencer
    this.grid = {}
    this.totalSteps = 0
    this.stepsPerBeat = 1
    this.currentStep = 0
    this.sampleCount = 0
    this.activeVoices = []

    // polyrhythm: where in the cycle we are (0..1), and per layer the last click index played
    this.polyParts = []
    this.polyCycleBeats = 4
    this.polyPhase = 0
    this.polyLastHits = []
    this.polyLastBeat = -1

    // piano
    this.pianoVoices = []

    // pitch
    this.pitchConfig = { ...DEFAULT_PITCH_CONFIG }
    this.pitchRingPos = 0
    this.pitchRingFill = 0
    this.pitchSinceDetect = 0
  }

  handleMessage(data) {
    if (!data || typeof data !== "object") return
    const { type, payload } = data

    switch (type) {
      case "SET_MODE":
        if (
          payload === "sequencer" ||
          payload === "pitch" ||
          payload === "piano" ||
          payload === "polyrhythm"
        ) {
          this.enterMode(payload)
        }
        break

      case "START":
        this.isPlaying = true
        this.idleReported = false
        break

      case "STOP":
        this.isPlaying = false
        this.currentStep = 0
        this.sampleCount = 0
        this.activeVoices = []
        this.polyPhase = 0
        this.polyLastHits = this.polyParts.map(() => -1)
        this.polyLastBeat = -1
        this.pianoVoices = []
        this.pitchRingFill = 0
        this.pitchSinceDetect = 0
        this.lastActiveTime = currentTime
        this.idleReported = false
        break

      case "SET_BPM":
        if (isPositiveNumber(payload)) this.bpm = Math.min(payload, MAX_BPM)
        break

      case "INIT_GRID": {
        if (!payload || typeof payload.grid !== "object" || payload.grid === null) break
        const { grid, gridLength, stepsPerBeat } = payload
        if (!Number.isInteger(gridLength) || gridLength <= 0) break
        if (!isStepsPerBeat(stepsPerBeat)) break

        const cleanGrid = {}
        for (const instrument in grid) {
          if (isInstrument(instrument) && Array.isArray(grid[instrument])) {
            cleanGrid[instrument] = grid[instrument].slice(0, gridLength)
          }
        }

        this.enterMode("sequencer")
        this.grid = cleanGrid
        this.totalSteps = gridLength
        this.stepsPerBeat = stepsPerBeat
        break
      }

      case "INIT_POLYRHYTHM": {
        if (!payload || !Array.isArray(payload.parts)) break
        const { parts, cycleBeats } = payload
        if (parts.length < 1 || parts.length > POLY_MAX_LAYERS) break
        if (!parts.every((n) => Number.isInteger(n) && n >= 1 && n <= POLY_MAX_PART)) break
        if (!Number.isInteger(cycleBeats) || cycleBeats < 1 || cycleBeats > POLY_MAX_CYCLE_BEATS) {
          break
        }

        this.enterMode("polyrhythm")
        this.polyParts = parts.slice()
        this.polyCycleBeats = cycleBeats
        this.polyLastHits = parts.map(() => -1)
        break
      }

      case "UPDATE_GRID": {
        if (!payload) break
        const { instrument, step, value } = payload
        if (!isInstrument(instrument) || !isStepIndex(step, this.totalSteps)) break
        ;(this.grid[instrument] ??= [])[step] = value
        break
      }

      case "UPDATE_SPB":
        if (isStepsPerBeat(payload)) this.stepsPerBeat = payload
        break

      case "NOTE_ON": {
        if (this.mode !== "piano" || !payload || !isNumberBetween(payload.freq, 20, 5000)) break
        if (this.pianoVoices.length >= PIANO_MAX_VOICES) this.pianoVoices.shift()
        this.pianoVoices.push(createPianoVoice(payload.freq))
        this.isPlaying = true
        this.idleReported = false
        break
      }

      case "LOAD_WASM":
        this.loadWasm(payload)
        break

      case "SET_PITCH_CONFIG":
        this.setPitchConfig(payload)
        break
    }
  }

  process(inputs, outputs) {
    if (!this.isPlaying) {
      this.checkIdle()
      return true
    }

    if (this.mode === "piano") {
      this.processPiano(outputs[0]?.[0])
    } else if (this.mode === "pitch") {
      // Outputs stay zero-filled: the node is wired to the speakers, and
      // echoing the mic back would feed back.
      this.processPitch(inputs[0]?.[0])
    } else if (this.mode === "polyrhythm") {
      this.processPolyrhythm(outputs[0]?.[0])
    } else {
      this.processSequencer(outputs[0]?.[0])
    }

    return true
  }

  checkIdle() {
    if (this.idleReported || this.lastActiveTime === null) return
    if (currentTime - this.lastActiveTime >= IDLE_SUSPEND_SECONDS) {
      this.idleReported = true
      this.port.postMessage({ type: "AUTO_SUSPEND" })
    }
  }

  loadWasm(bytes) {
    if (this.wasm) {
      this.port.postMessage({ type: "WASM_READY" })
      return
    }
    // toString rather than instanceof: robust to ArrayBuffers from another realm.
    const isBuffer = Object.prototype.toString.call(bytes) === "[object ArrayBuffer]"
    if (this.wasmLoading || !isBuffer || bytes.byteLength === 0) return

    this.wasmLoading = true
    instantiatePitchWasm(bytes)
      .then((wasm) => {
        this.tuner = wasm.tuner_new(this.pitchConfig.windowSize)
        this.wasm = wasm
        this.port.postMessage({ type: "WASM_READY" })
      })
      .catch(() => {
        this.port.postMessage({ type: "WASM_ERROR" })
      })
      .finally(() => {
        this.wasmLoading = false
      })
  }

  setPitchConfig(payload) {
    if (!payload || typeof payload !== "object") return
    if (this.mode !== "pitch") this.enterMode("pitch")

    const config = this.pitchConfig
    if (PITCH_WINDOW_SIZES.includes(payload.windowSize)) config.windowSize = payload.windowSize
    if (isNumberBetween(payload.hopMs, 10, 500)) config.hopMs = payload.hopMs
    if (isNumberBetween(payload.gate, 0, 1)) config.gate = payload.gate
    if (isNumberBetween(payload.clarity, 0, 1)) config.clarity = payload.clarity

    const minFreq = isNumberBetween(payload.minFreq, 1, 20000) ? payload.minFreq : config.minFreq
    const maxFreq = isNumberBetween(payload.maxFreq, 1, 20000) ? payload.maxFreq : config.maxFreq
    if (minFreq < maxFreq) {
      config.minFreq = minFreq
      config.maxFreq = maxFreq
    }
  }

  processPitch(input) {
    if (!input) return

    const ring = this.pitchRing
    const first = Math.min(input.length, PITCH_RING_SIZE - this.pitchRingPos)
    ring.set(input.subarray(0, first), this.pitchRingPos)
    if (first < input.length) ring.set(input.subarray(first), 0)
    this.pitchRingPos = (this.pitchRingPos + input.length) % PITCH_RING_SIZE
    this.pitchRingFill = Math.min(PITCH_RING_SIZE, this.pitchRingFill + input.length)
    this.pitchSinceDetect += input.length

    const { windowSize, hopMs } = this.pitchConfig
    if (this.pitchRingFill >= windowSize && this.pitchSinceDetect >= (hopMs / 1000) * sampleRate) {
      this.pitchSinceDetect = 0
      this.detectPitch()
    }
  }

  // Runs the detector on the newest windowSize samples and posts one PITCH message.
  detectPitch() {
    const { windowSize, gate, clarity, minFreq, maxFreq } = this.pitchConfig
    const ring = this.pitchRing
    const start = (this.pitchRingPos - windowSize + PITCH_RING_SIZE) % PITCH_RING_SIZE

    let sumSquares = 0
    for (let i = 0; i < windowSize; i++) {
      const v = ring[(start + i) % PITCH_RING_SIZE]
      sumSquares += v * v
    }
    const rms = Math.sqrt(sumSquares / windowSize)

    let freq = 0
    let found = 0
    if (this.wasm && rms >= gate) {
      try {
        // Same call sequence as the wasm-bindgen glue: the callee frees the input, we free the result.
        const wasm = this.wasm
        const ptr = wasm.__wbindgen_malloc(windowSize * 4, 4) >>> 0
        const input = new Float32Array(wasm.memory.buffer, ptr, windowSize)
        const tail = PITCH_RING_SIZE - start
        if (tail >= windowSize) {
          input.set(ring.subarray(start, start + windowSize))
        } else {
          input.set(ring.subarray(start))
          input.set(ring.subarray(0, windowSize - tail), tail)
        }

        const [outPtr, outLen] = wasm.tuner_detect(
          this.tuner,
          ptr,
          windowSize,
          sampleRate,
          gate * gate * windowSize,
          clarity,
        )
        const out = new Float64Array(wasm.memory.buffer, outPtr, outLen)
        freq = out[0]
        found = out[1]
        wasm.__wbindgen_free(outPtr, outLen * 8, 8)
      } catch {
        // A trap leaves the wasm instance in an unknown state: stop using it.
        this.wasm = null
        this.port.postMessage({ type: "WASM_ERROR" })
      }
    }

    if (!(freq >= minFreq && freq <= maxFreq)) {
      freq = 0
      found = 0
    }
    this.port.postMessage({ type: "PITCH", payload: { freq, clarity: found, rms } })
  }

  processPiano(channel) {
    if (!channel) return

    for (let i = 0; i < channel.length; i++) {
      let mixedSample = 0

      for (let j = this.pianoVoices.length - 1; j >= 0; j--) {
        const voice = this.pianoVoices[j]

        mixedSample += renderPianoVoice(voice)
        voice.elapsed++

        if (voice.elapsed >= voice.length) {
          this.pianoVoices.splice(j, 1)
        }
      }

      channel[i] = Math.tanh(mixedSample)
    }

    if (this.pianoVoices.length === 0) {
      // Nothing left to render: stop, so the tab can auto-suspend after the idle period.
      this.isPlaying = false
      this.lastActiveTime = currentTime
      this.idleReported = false
      this.port.postMessage({ type: "NOTES_DONE" })
    }
  }

  processSequencer(channel) {
    if (!channel || !this.totalSteps) return

    const samplesPerStep = (sampleRate * 60) / this.bpm / this.stepsPerBeat

    for (let i = 0; i < channel.length; i++) {
      if (this.sampleCount <= 0) {
        this.triggerStep(this.currentStep)
        this.port.postMessage({ type: "TICK", step: this.currentStep })

        this.sampleCount += samplesPerStep
        this.currentStep = (this.currentStep + 1) % this.totalSteps
      }

      let mixedSample = 0

      for (let j = this.activeVoices.length - 1; j >= 0; j--) {
        const voice = this.activeVoices[j]

        mixedSample += renderVoice(voice)
        voice.elapsed++

        if (voice.elapsed >= voice.length) {
          this.activeVoices.splice(j, 1)
        }
      }

      channel[i] = Math.tanh(mixedSample)
      this.sampleCount--
    }
  }

  // The cycle is one lap (phase 0..1). Layer i clicks whenever floor(phase * parts[i]) moves on, so
  // every layer is evenly spaced and all of them hit together at the start. Posts a TICK on each
  // beat, so the page can place its dots between the ticks with the audio clock.
  processPolyrhythm(channel) {
    const parts = this.polyParts
    if (!channel || parts.length === 0) return

    const phasePerSample = 1 / ((sampleRate * 60 * this.polyCycleBeats) / this.bpm)

    for (let i = 0; i < channel.length; i++) {
      for (let layer = 0; layer < parts.length; layer++) {
        const hit = Math.floor(this.polyPhase * parts[layer] + 1e-9)
        if (hit !== this.polyLastHits[layer]) {
          this.polyLastHits[layer] = hit
          const config = POLY_CONFIGS[layer]
          const length = Math.round(config.duration * sampleRate)
          this.activeVoices.push({ config, length, elapsed: 0, phase: 0, lastNoise: 0 })
        }
      }

      const beat = Math.floor(this.polyPhase * this.polyCycleBeats + 1e-9)
      if (beat !== this.polyLastBeat) {
        this.polyLastBeat = beat
        this.port.postMessage({ type: "TICK", step: beat })
      }

      let mixedSample = 0

      for (let j = this.activeVoices.length - 1; j >= 0; j--) {
        const voice = this.activeVoices[j]

        mixedSample += renderVoice(voice)
        voice.elapsed++

        if (voice.elapsed >= voice.length) {
          this.activeVoices.splice(j, 1)
        }
      }

      channel[i] = Math.tanh(mixedSample)

      this.polyPhase += phasePerSample
      if (this.polyPhase >= 1) this.polyPhase -= 1
    }
  }

  triggerStep(step) {
    for (const instrument in this.grid) {
      if (this.grid[instrument][step] === 1) {
        const config = INSTRUMENT_CONFIG[instrument]
        const length = Math.round(config.duration * sampleRate)
        this.activeVoices.push({ config, length, elapsed: 0, phase: 0, lastNoise: 0 })
      }
    }
  }
}

registerProcessor("audio-processor", AudioProcessor)
