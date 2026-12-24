/** Tiny synth. The context is created on the first sound, which is always a user gesture. */

let ctx: AudioContext | null = null
let out: GainNode
let noise: AudioBuffer
let muted = false

export function setMuted(value: boolean): void {
  muted = value
}

function ready(): AudioContext | null {
  if (muted) return null
  try {
    if (!ctx) {
      ctx = new AudioContext()
      out = ctx.createGain()
      out.gain.value = 0.5
      out.connect(ctx.destination)
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state !== 'running') void ctx.resume()
    return ctx
  } catch {
    return null // No audio device: play silently.
  }
}

function tone(
  ac: AudioContext, type: OscillatorType, from: number, to: number,
  at: number, length: number, peak: number,
): void {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

/** Relay-like tick: a filtered noise transient over a short low thunk. */
export function click(): void {
  const ac = ready()
  if (!ac) return
  const t = ac.currentTime
  const src = ac.createBufferSource()
  const band = ac.createBiquadFilter()
  const gain = ac.createGain()
  src.buffer = noise
  band.type = 'bandpass'
  band.frequency.value = 2600 + Math.random() * 500
  gain.gain.setValueAtTime(0.22, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
  src.connect(band).connect(gain).connect(out)
  src.start(t)
  tone(ac, 'triangle', 190, 90, t, 0.05, 0.22)
}

const SCALE = [0, 2, 4, 7, 9]
const pitch = (step: number): number =>
  392 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12)

/** One soft note when a target lights; climbs as the board fills up. */
export function chime(progress: number): void {
  const ac = ready()
  if (!ac) return
  const f = pitch(Math.round(progress * 7))
  tone(ac, 'sine', f, f, ac.currentTime + 0.07, 0.4, 0.13)
}

export function complete(): void {
  const ac = ready()
  if (!ac) return
  ;[0, 2, 3, 5, 7].forEach((step, i) => {
    const f = pitch(step)
    const at = ac.currentTime + 0.12 + i * 0.085
    tone(ac, 'sine', f, f, at, 0.9, 0.15)
    tone(ac, 'sine', f * 2, f * 2, at, 0.5, 0.04)
  })
}
