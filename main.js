import {
  switches, cases, themes, copy, packFor, initialBuild, heroSwitches, heroCases, switchHousing,
} from "./catalog.js"
import { layout } from "./layouts.js"
import { createAudio, soundParams } from "./audio.js"
import { createStage } from "./scene.js"

const build = structuredClone(initialBuild)
let lang = localStorage.getItem("keysound-lang") === "vi" ? "vi" : "en"
const audio = createAudio()
const canvas = document.querySelector("#stage")
const stage = createStage(canvas)
const statusEl = document.querySelector("#status")
let pack = packFor(build)
let armed = false
let failed = false
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
const heading = document.querySelector("h1")
const rings = [...document.querySelectorAll(".rings .ring")]
let ringIndex = 0
let lastThump = -Infinity
// The control the visitor just picked springs once; the tray is rebuilt on every pick, so it is marked by key.
let picked = null

// The Windows installer's file name carries the version, so it has no fixed latest/download URL, and a
// Mac-only release can become "latest". Use the newest published release that has a .exe; the hard-coded
// href stays as the fallback when the API is unreachable or rate-limited.
async function resolveWindowsDownload() {
  try {
    const res = await fetch("https://api.github.com/repos/h-vien/keysound-page/releases?per_page=20")
    if (!res.ok) return
    for (const release of await res.json()) {
      if (release.draft || release.prerelease) continue
      const exe = release.assets.find((asset) => /\.exe$/i.test(asset.name))
      if (!exe) continue
      for (const link of document.querySelectorAll('.download[data-os="win"]')) link.href = exe.browser_download_url
      return
    }
  } catch {
    // keep the fallback link
  }
}

function t(key) {
  return copy[lang][key]
}

function applyCopy() {
  document.documentElement.lang = lang
  document.title = `Keysound: ${t("title")}`
  document.querySelector(".lang").setAttribute("aria-label", t("langLabel"))
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n)
  canvas.setAttribute("aria-label", t("stageLabel"))
  for (const btn of document.querySelectorAll(".lang button")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang))
  }
  renderTray()
  paintStatus()
}

function paintStatus() {
  if (failed) statusEl.textContent = t("error")
  else if (!armed) statusEl.textContent = t("hint")
  else statusEl.textContent = t("ready")
}

// The hero offers three choices: switch, case and keycap theme. Foam, lube and layout
// keep the app's defaults so the first screen stays one keyboard and a short row of parts.
function renderTray() {
  const root = document.querySelector("#tray")
  root.innerHTML = ""
  root.append(group(t("switch"), heroSwitches.map((id) => switches.find((s) => s.id === id)), (item) => chipButton({
    key: `switch:${item.id}`,
    pressed: item.id === build.switchId,
    title: item.title.replace("Cherry MX ", "MX "),
    dot: switchHousing[item.id],
    label: `${item.title}, ${item.feel[lang]}`,
    onClick: () => { build.switchId = item.id; changedPack() },
  })))
  root.append(group(t("case"), heroCases.map((id) => cases.find((c) => c.id === id)), (item) => chipButton({
    key: `case:${item.id}`,
    pressed: item.id === build.caseId,
    title: item[lang],
    label: `${item[lang]}, ${item.blurb[lang]}`,
    onClick: () => { build.caseId = item.id; syncScene(); renderTray() },
  })))

  const theme = themes.find((item) => item.id === build.themeId)
  const themeGroup = document.createElement("div")
  themeGroup.className = "group"
  const themeLabel = document.createElement("p")
  themeLabel.className = "label"
  themeLabel.textContent = t("theme")
  const themeName = document.createElement("span")
  themeName.className = "theme-name"
  themeName.textContent = theme.name
  themeLabel.append(" ", themeName)
  const swatches = document.createElement("div")
  swatches.className = "swatches"
  for (const item of themes) {
    const btn = document.createElement("button")
    btn.type = "button"
    btn.className = "swatch"
    btn.style.background = item.alpha
    btn.style.boxShadow = `inset 0 0 0 7px ${item.mod}`
    btn.setAttribute("aria-pressed", String(item.id === build.themeId))
    btn.setAttribute("aria-label", item.name)
    btn.title = item.name
    if (picked === `theme:${item.id}`) btn.classList.add("picked")
    btn.addEventListener("click", () => { picked = `theme:${item.id}`; build.themeId = item.id; syncScene(); renderTray() })
    swatches.append(btn)
  }
  themeGroup.append(themeLabel, swatches)
  root.append(themeGroup)
  picked = null
}

function group(title, items, render) {
  const wrap = document.createElement("div")
  wrap.className = "group"
  const label = document.createElement("p")
  label.className = "label"
  label.textContent = title
  const row = document.createElement("div")
  row.className = "chips"
  for (const item of items) row.append(render(item))
  wrap.append(label, row)
  return wrap
}

function chipButton({ key, pressed, title, dot, label, onClick }) {
  const btn = document.createElement("button")
  btn.type = "button"
  btn.className = dot ? "chip dotted" : "chip"
  btn.setAttribute("aria-pressed", String(pressed))
  if (label) btn.title = label
  if (dot) {
    // The switch's stem colour, the same one the 3D housing takes.
    const mark = document.createElement("span")
    mark.className = "stem"
    mark.style.background = dot
    btn.append(mark)
  }
  const text = document.createElement("span")
  text.className = "chip-text"
  text.textContent = title
  btn.append(text)
  btn.addEventListener("click", () => { picked = key; onClick() })
  if (key && key === picked) btn.classList.add("picked")
  return btn
}

function syncScene() {
  stage.apply(layout(build.layout), build)
}

async function changedPack() {
  pack = packFor(build)
  syncScene()
  renderTray()
  if (!armed) return
  failed = false
  statusEl.textContent = t("loading")
  try {
    await audio.use(pack.dir)
    paintStatus()
  } catch {
    failed = true
    paintStatus()
  }
}

async function unlock() {
  await audio.resume()
  if (armed && !failed) return
  statusEl.textContent = t("loading")
  try {
    await audio.use(pack.dir)
    armed = true
    failed = false
  } catch {
    failed = true
  }
  paintStatus()
}

// A ripple from the key that went down, and the heading gives under a key, at most once a beat.
function react(code) {
  if (reduced) return
  const at = stage.screenOf(code)
  if (at) {
    const ring = rings[ringIndex++ % rings.length]
    ring.style.setProperty("--rx", `${at.x.toFixed(0)}px`)
    ring.style.setProperty("--ry", `${at.y.toFixed(0)}px`)
    ring.classList.remove("go")
    void ring.offsetWidth
    ring.classList.add("go")
  }
  const now = performance.now()
  if (now - lastThump > 260) {
    lastThump = now
    heading.classList.remove("thump")
    void heading.offsetWidth
    heading.classList.add("thump")
  }
}

function strike(code, down) {
  stage.press(code, down)
  if (down) react(code)
  if (!armed || failed) return
  audio.play(code, down, soundParams(build, code, pack.native))
}

const held = new Set()
window.addEventListener("keydown", async (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.code === "Tab") return
  if (e.target.closest("input, textarea, select")) return
  e.preventDefault()
  if (held.has(e.code)) return
  held.add(e.code)
  await unlock()
  strike(e.code, true)
})
window.addEventListener("keyup", (e) => {
  if (!held.has(e.code)) return
  held.delete(e.code)
  strike(e.code, false)
})

let pointerCode = null
canvas.addEventListener("pointerdown", async (e) => {
  await unlock()
  pointerCode = stage.codeAt(e)
  if (pointerCode) strike(pointerCode, true)
})
function releasePointer() {
  if (!pointerCode) return
  strike(pointerCode, false)
  pointerCode = null
}
canvas.addEventListener("pointerup", releasePointer)
canvas.addEventListener("pointercancel", releasePointer)

document.querySelectorAll(".lang button").forEach((btn) => {
  btn.addEventListener("click", () => {
    lang = btn.dataset.lang
    localStorage.setItem("keysound-lang", lang)
    applyCopy()
  })
})

// The first-run steps light one by one as they reach the middle of the screen.
function lightSteps() {
  const steps = document.querySelectorAll(".steps li")
  if (reduced || !("IntersectionObserver" in window)) return
  document.documentElement.classList.add("steps-motion")
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add("lit")
      io.unobserve(entry.target)
    }
  }, { rootMargin: "0px 0px -45% 0px" })
  steps.forEach((step) => io.observe(step))
}

window.addEventListener("resize", () => stage.resize())
lightSteps()
resolveWindowsDownload()
applyCopy()
syncScene()
stage.resize()
