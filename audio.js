const cache = new Map()
const voices = []
const MAX_VOICES = 24

function emptyParams() {
  return { pitch: 1, gainDb: 0, lowShelfDb: 0, highShelfDb: 0, lowPassHz: null, dampen: 0 }
}

function add(a, b) {
  const lowPassHz = a.lowPassHz == null ? b.lowPassHz : b.lowPassHz == null ? a.lowPassHz : Math.min(a.lowPassHz, b.lowPassHz)
  return {
    pitch: a.pitch * b.pitch,
    gainDb: a.gainDb + b.gainDb,
    lowShelfDb: a.lowShelfDb + b.lowShelfDb,
    highShelfDb: a.highShelfDb + b.highShelfDb,
    lowPassHz,
    dampen: Math.min(1, a.dampen + b.dampen),
  }
}

function group(code) {
  if (code === "Space") return "space"
  if (code === "Enter" || code === "NumpadEnter") return "enter"
  if (code === "Backspace") return "backspace"
  if (code.startsWith("Shift")) return "shift"
  if (code === "Tab") return "tab"
  if (code === "CapsLock") return "caps"
  return "alpha"
}

export function soundParams(build, code, native) {
  let p = emptyParams()
  if (!native) {
    if (build.material === "abs") p = add(p, { ...emptyParams(), pitch: 1.04, highShelfDb: 2.5 })
    else p = add(p, { ...emptyParams(), pitch: 0.96, highShelfDb: -2.5, lowShelfDb: 1 })
  }
  const cases = {
    aluminum: { pitch: 1.03, lowShelfDb: -1, highShelfDb: 2 },
    wood: { pitch: 0.95, lowShelfDb: 2.5, highShelfDb: -2.5, dampen: 0.1 },
    plastic: { pitch: 1, lowShelfDb: 1, highShelfDb: -0.5 },
    acrylic: { pitch: 1.05, lowShelfDb: -1.5, highShelfDb: 3 },
    brass: { pitch: 1.06, lowShelfDb: -1.5, highShelfDb: 3.2 },
    polycarbonate: { pitch: 0.96, lowShelfDb: 2.8, highShelfDb: -2.2, dampen: 0.12 },
  }
  const foams = {
    none: {},
    caseFoam: { highShelfDb: -1.5, lowShelfDb: 1, dampen: 0.35, gainDb: -0.5 },
    plateFoam: { highShelfDb: -2.5, dampen: 0.3, gainDb: -0.5 },
    full: { highShelfDb: -4, lowShelfDb: 1.5, dampen: 0.6, gainDb: -1, lowPassHz: 9000 },
    tapeMod: { pitch: 0.98, lowShelfDb: 2.2, highShelfDb: -1.2, dampen: 0.42, gainDb: 0.4, lowPassHz: 11500 },
  }
  p = add(p, { ...emptyParams(), ...cases[build.caseId] })
  p = add(p, { ...emptyParams(), ...foams[build.foam] })
  const lube = Math.max(0, Math.min(3, build.lube))
  p = add(p, { ...emptyParams(), highShelfDb: -0.8 * lube, gainDb: -0.3 * lube, dampen: 0.04 * lube })
  const stab = { space: 0.88, enter: 0.93, backspace: 0.94, shift: 0.94, tab: 0.97, caps: 0.97 }
  if (stab[group(code)]) p = add(p, { ...emptyParams(), pitch: stab[group(code)] })
  const s = build.sculpt
  p = add(p, {
    ...emptyParams(),
    pitch: 2 ** ((s.pitch * 2) / 12),
    highShelfDb: s.brightness * 6,
    lowShelfDb: s.depth * 6,
    gainDb: s.gain * 6,
  })
  return p
}

export function createAudio() {
  const ctx = new AudioContext()
  let current = null

  async function load(dir) {
    if (cache.has(dir)) return cache.get(dir)
    const pending = (async () => {
      const cfg = await fetch(`packs/${dir}/config.json`).then((r) => {
        if (!r.ok) throw new Error(dir)
        return r.json()
      })
      const names = new Set()
      if (cfg.definition_method === "single") names.add(cfg.audio_file)
      else for (const def of Object.values(cfg.definitions)) if (def.audio_file) names.add(def.audio_file)
      const buffers = {}
      await Promise.all([...names].map(async (name) => {
        const res = await fetch(`packs/${dir}/${name}`)
        if (!res.ok) throw new Error(name)
        const raw = await res.arrayBuffer()
        buffers[name] = await ctx.decodeAudioData(raw)
      }))
      return { cfg, buffers }
    })()
    cache.set(dir, pending)
    try {
      return await pending
    } catch (err) {
      cache.delete(dir)
      throw err
    }
  }

  async function use(dir) {
    current = await load(dir)
    return current
  }

  function play(code, down, params) {
    if (!current || ctx.state !== "running") return false
    const def = current.cfg.definitions[code] || current.cfg.definitions.KeyA
    if (!def || !def.timing) return false
    const slice = def.timing[down ? 0 : 1] || def.timing[0]
    if (!slice) return false
    const file = def.audio_file || current.cfg.audio_file
    const buffer = current.buffers[file]
    if (!buffer) return false
    const start = slice[0] / 1000
    const dur = Math.max(0.02, (slice[1] - slice[0]) / 1000)
    if (start >= buffer.duration) return false

    const pitch = params.pitch * (1 + (Math.random() - 0.5) * 0.06)
    const gainDb = params.gainDb + (Math.random() - 0.5) * 4
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = Math.max(0.5, Math.min(2, pitch))

    const low = ctx.createBiquadFilter()
    low.type = "lowshelf"
    low.frequency.value = 250
    low.gain.value = params.lowShelfDb

    const high = ctx.createBiquadFilter()
    high.type = "highshelf"
    high.frequency.value = 3500
    high.gain.value = params.highShelfDb

    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = params.lowPassHz || 18000
    lp.Q.value = 0.707

    const gain = ctx.createGain()
    const now = ctx.currentTime
    const lin = Math.min(1.4, 10 ** (gainDb / 20))
    const outDur = dur / src.playbackRate.value
    const endLin = Math.max(0.0008, lin * Math.exp(-(params.dampen * 4)))
    gain.gain.setValueAtTime(lin, now)
    if (params.dampen > 0.01) gain.gain.exponentialRampToValueAtTime(endLin, now + outDur)

    src.connect(low)
    low.connect(high)
    high.connect(lp)
    lp.connect(gain)
    gain.connect(ctx.destination)
    src.start(now, start, Math.min(dur, buffer.duration - start))
    src.stop(now + outDur + 0.02)
    voices.push(src)
    src.onended = () => {
      const i = voices.indexOf(src)
      if (i >= 0) voices.splice(i, 1)
      src.disconnect()
    }
    while (voices.length > MAX_VOICES) {
      const old = voices.shift()
      try { old.stop() } catch { /* already ended */ }
    }
    return true
  }

  return {
    ctx,
    use,
    play,
    resume() { return ctx.state === "suspended" ? ctx.resume() : Promise.resolve() },
  }
}
