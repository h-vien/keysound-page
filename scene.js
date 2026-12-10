// The website's 3D keyboard, ported from the Mac app's SceneKit builder
// (KeyboardScene.swift, KeycapAsset.swift, KeycapArtwork.swift, ProceduralMaterials.swift)
// so the page shows the same board: sculpted Cherry keycaps with printed tops, a recessed
// case on a tilted board, the stitched deskmat, the oak table and the props behind it.
import * as THREE from "three"
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js"
import { cases, themes, switchHousing } from "./catalog.js"
import { legend } from "./layouts.js"

// ─── Colour helpers ───────────────────────────────────────────────────────────

function hexRGB(hex) {
  const n = parseInt(hex.replace("#", ""), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgbHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`
}
function blend(a, b, f) {
  const x = hexRGB(a), y = hexRGB(b)
  return rgbHex(x.map((v, i) => v + (y[i] - v) * f))
}
function luminance(hex) {
  const [r, g, b] = hexRGB(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
function rgba(hex, a) {
  const [r, g, b] = hexRGB(hex)
  return `rgba(${r},${g},${b},${a})`
}

// ─── Key groups (KeyCodeMap.swift) ────────────────────────────────────────────

function isModifier(code) {
  if (code.startsWith("Key") || code.startsWith("Digit") || code === "Space") return false
  if (code.startsWith("Numpad")) return Number.isNaN(Number(code.slice(6)))
  const known = ["Enter", "NumpadEnter", "Backspace", "ShiftLeft", "ShiftRight", "Tab", "CapsLock",
    "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "ContextMenu",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Insert",
    "Delete", "PrintScreen", "ScrollLock", "Pause", "NumLock"]
  if (known.includes(code)) return true
  return /^F\d+$/.test(code)
}

const SHIFTED = {
  Digit1: "!", Digit2: "@", Digit3: "#", Digit4: "$", Digit5: "%", Digit6: "^", Digit7: "&", Digit8: "*",
  Digit9: "(", Digit0: ")", Minus: "_", Equal: "+", BracketLeft: "{", BracketRight: "}", Backslash: "|",
  Semicolon: ":", Quote: "\"", Comma: "<", Period: ">", Slash: "?", Backquote: "~",
}
function legendPair(code) {
  if (code === "Backspace") return ["delete", null]
  if (code === "Enter") return ["return", null]
  if (code === "NumpadEnter") return ["enter", null]
  const primary = code === "Space" ? "" : legend(code)
  return [primary, SHIFTED[code] || null]
}

// ─── Keycap colours (KeycapArtwork.colors) ────────────────────────────────────

function keyColors(code, theme) {
  let bg
  if (theme.pattern === "alpine") {
    if (code === "Space") bg = theme.space
    else if (["Escape", "ControlLeft", "ControlRight", "End"].includes(code)) bg = theme.accent
    else if (code === "Enter" || code === "NumpadEnter") bg = theme.secondary
    else bg = isModifier(code) ? theme.mod : theme.alpha
  } else {
    if (code === "Space") bg = theme.space
    else if (code === "Escape" || code === "Enter" || code === "NumpadEnter") bg = theme.accent
    else bg = isModifier(code) ? theme.mod : theme.alpha
  }
  let ink = theme.legend
  if (contrast(bg, ink) < 2.6) ink = luminance(bg) > 0.42 ? "#332B25" : "#FBF6EC"
  const skirt = theme.pattern === "alpine" && code === "Space"
    ? "#4B6947"
    : blend(bg, "#1E1916", luminance(bg) > 0.5 ? 0.065 : 0.12)
  return { top: bg, skirt, ink }
}

// ─── Keycap top artwork (KeycapArtwork.topImage) ──────────────────────────────
// Drawn in canvas space (y down); the app's NSImage coordinates are y up, so y → H − y.

function pineTree(g, x, y, height, color) {
  g.fillStyle = color
  for (let tier = 0; tier < 3; tier++) {
    const y0 = y - height * tier * 0.24
    const w = height * (0.48 - tier * 0.11)
    const h = height * 0.44
    g.beginPath()
    g.moveTo(x, y0 - h)
    g.lineTo(x - w / 2, y0)
    g.lineTo(x + w / 2, y0)
    g.closePath()
    g.fill()
  }
}

function leafSprig(g, x, y, scale, color) {
  const s = 26 * scale
  g.strokeStyle = color
  g.fillStyle = color
  g.lineWidth = Math.max(2, 3 * scale)
  g.lineCap = "round"
  g.beginPath()
  g.moveTo(x - s * 0.45, y + s * 0.55)
  g.bezierCurveTo(x - s * 0.1, y, x + s * 0.15, y - s * 0.25, x + s * 0.45, y - s * 0.55)
  g.stroke()
  for (const [dx, dy, ang] of [[-0.18, 0.08, 0.7], [0.18, -0.04, -0.7], [0.04, 0.34, 0.55]]) {
    g.save()
    g.translate(x + s * dx, y - s * dy)
    g.rotate(-ang)
    g.beginPath()
    g.ellipse(0, 0, s * 0.22, s * 0.1, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
}

function cloud(g, x, y, scale, color) {
  g.fillStyle = color
  for (const [dx, dy, r] of [[-22, 2, 14], [-4, -6, 19], [16, 0, 15], [0, 6, 14]]) {
    g.beginPath()
    g.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2)
    g.fill()
  }
}

function alpineSpace(g, W, H) {
  const Y = (f) => H - H * f
  // The app's gradient runs bottom→top: cream at the foot, sage at the crest.
  const sky2 = g.createLinearGradient(0, H, 0, 0)
  sky2.addColorStop(0, "#F4EFE2")
  sky2.addColorStop(0.5, "#DDE8D4")
  sky2.addColorStop(1, "#BFD4B4")
  g.fillStyle = sky2
  g.fillRect(0, 0, W, H)
  g.fillStyle = "rgba(255,249,232,0.95)"
  g.beginPath()
  g.arc(W * 0.74 + 34, Y(0.6) - 34, 34, 0, Math.PI * 2)
  g.fill()
  cloud(g, W * 0.22, Y(0.8), 1, "rgba(250,246,236,0.9)")
  cloud(g, W * 0.56, Y(0.82), 0.82, "rgba(250,246,236,0.85)")
  const hill = (pts, color) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, H)
    g.lineTo(0, Y(pts[0]))
    for (const [x1, y1, x2, y2, x, y] of pts[1]) g.bezierCurveTo(W * x1, Y(y1), W * x2, Y(y2), W * x, Y(y))
    g.lineTo(W, H)
    g.closePath()
    g.fill()
  }
  hill([0.54, [[0.14, 0.62, 0.24, 0.86, 0.34, 0.78], [0.48, 0.58, 0.58, 0.84, 0.7, 0.72], [0.82, 0.56, 0.92, 0.64, 1, 0.56]]], "#9BB890")
  hill([0.44, [[0.18, 0.64, 0.32, 0.36, 0.46, 0.5], [0.68, 0.68, 0.84, 0.36, 1, 0.52]]], "#6B8D60")
  hill([0.28, [[0.22, 0.42, 0.38, 0.18, 0.55, 0.3], [0.74, 0.44, 0.88, 0.24, 1, 0.34]]], "#456341")
  for (const [fx, fy, sc] of [[0.14, 0.26, 1.25], [0.18, 0.28, 1.05], [0.21, 0.25, 0.9], [0.64, 0.28, 1.15],
    [0.69, 0.3, 1.38], [0.74, 0.26, 0.96], [0.86, 0.25, 1.08]]) {
    pineTree(g, W * fx, Y(fy), 54 * sc, "#2B442A")
  }
}

function hash(s) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0x7fffffff
  return h
}

// Returns true when the artwork replaces the printed legend.
function drawPattern(g, W, H, slot, theme) {
  if (theme.pattern !== "alpine") return false
  const code = slot.code
  if (code === "Space") {
    alpineSpace(g, W, H)
    return true
  }
  if (["Escape", "ControlLeft", "ControlRight", "End"].includes(code)) {
    const cx = W / 2, cy = H / 2
    const r = Math.min(W, H) * 0.3
    g.fillStyle = "#F4EDE0"
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fill()
    if (code === "Escape") pineTree(g, cx, cy + r * 0.55, r * 1.15, "#4B6947")
    else leafSprig(g, cx, cy, 0.95, "#587852")
    return true
  }
  if (isModifier(code) && W > H * 1.25) leafSprig(g, W - 38, H - 38, 0.62, "rgba(244,237,224,0.55)")
  else if (!isModifier(code) && hash(code) % 7 === 0) leafSprig(g, W - 34, H - 34, 0.42, "rgba(122,152,114,0.45)")
  return false
}

function dishShading(g, W, H, isSpace, glossy, base) {
  if (isSpace) {
    const grad = g.createLinearGradient(0, H, 0, 0)
    grad.addColorStop(0, "rgba(0,0,0,0.08)")
    grad.addColorStop(0.52, `rgba(255,255,255,${glossy ? 0.14 : 0.07})`)
    grad.addColorStop(1, "rgba(0,0,0,0.04)")
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
  } else {
    const bowl = luminance(base) > 0.35 ? 0.065 : 0.12
    const grad = g.createRadialGradient(W / 2, H / 2 + H * 0.04, 0, W / 2, H / 2, Math.max(W, H) * 0.62)
    grad.addColorStop(0, `rgba(0,0,0,${bowl})`)
    grad.addColorStop(0.55, `rgba(0,0,0,${bowl * 0.35})`)
    grad.addColorStop(1, `rgba(255,255,255,${glossy ? 0.1 : 0.05})`)
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
  }
  g.strokeStyle = `rgba(255,255,255,${glossy ? 0.16 : 0.09})`
  g.lineWidth = 3
  g.beginPath()
  g.roundRect(5, 5, W - 10, H - 10, 22)
  g.stroke()
}

const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif'

function text(g, str, x, cy, size, color, align) {
  g.font = `700 ${size}px ${FONT}`
  g.fillStyle = color
  g.textAlign = align
  g.textBaseline = "middle"
  g.fillText(str, x, cy)
}

function drawLegend(g, W, H, code, ink, profile) {
  const [primary, shifted] = legendPair(code)
  if (!primary) return
  const wide = W > H * 1.25
  const long = primary.length > 2
  if (profile === "cherry") {
    if (shifted) {
      text(g, shifted, 24, 28 + 29, 44, rgba(ink, 0.86), "left")
      text(g, primary, 24, 84 + 35, 58, ink, "left")
    } else if (wide) {
      text(g, primary, 28, H / 2, long ? 46 : 56, ink, "left")
    } else {
      text(g, primary, 26, 28 + 44, long ? 40 : 72, ink, "left")
    }
  } else {
    if (shifted) {
      text(g, shifted, W / 2, H * 0.31, 36, rgba(ink, 0.82), "center")
      text(g, primary, W / 2, H * 0.65, 50, ink, "center")
    } else {
      const size = long ? (wide ? 44 : 36) : profile === "sa" ? 74 : 64
      text(g, primary, W / 2, H / 2, size, ink, "center")
    }
  }
}

function topTexture(slot, theme, materialId, colors, maxAniso) {
  const H = 216
  const W = Math.min(1360, Math.max(H, Math.round(H * (slot.w / slot.h))))
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext("2d")
  g.fillStyle = colors.top
  g.fillRect(0, 0, W, H)
  const replaced = drawPattern(g, W, H, slot, theme)
  dishShading(g, W, H, slot.code === "Space", materialId === "abs", colors.top)
  if (!replaced) drawLegend(g, W, H, slot.code, colors.ink, theme.profile)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAniso
  return tex
}

// ─── Sculpted keycap mesh (KeycapAsset.buildKeycapGeometry) ───────────────────

const SPECS = {
  cherry: {
    height: 0.48, bottomMargin: 0.068, topInsetX: 0.145, topInsetZ: 0.155, bottomCornerR: 0.095,
    topCornerR: 0.085, shoulderHeight: 0.062, dishDepth: 0.044, dishCylindrical: 0.72,
    rowHeights: [1.14, 1.08, 0.96, 0.92, 0.98, 1.0], rowPitches: [-0.11, -0.075, -0.025, 0.015, 0.075, 0.045],
    wallBulge: 0.008, topShiftZ: -0.028,
  },
  moa: {
    height: 0.5, bottomMargin: 0.062, topInsetX: 0.125, topInsetZ: 0.125, bottomCornerR: 0.21,
    topCornerR: 0.22, shoulderHeight: 0.098, dishDepth: 0.052, dishCylindrical: 0.08,
    rowHeights: [1, 1, 1, 1, 1, 1], rowPitches: [-0.015, -0.01, 0, 0.008, 0.015, 0.015],
    wallBulge: 0.036, topShiftZ: -0.008,
  },
  sa: {
    height: 0.64, bottomMargin: 0.068, topInsetX: 0.185, topInsetZ: 0.185, bottomCornerR: 0.135,
    topCornerR: 0.145, shoulderHeight: 0.082, dishDepth: 0.068, dishCylindrical: 0,
    rowHeights: [1.16, 1.1, 0.98, 0.92, 0.98, 1.02], rowPitches: [-0.13, -0.09, -0.03, 0.02, 0.085, 0.03],
    wallBulge: 0.015, topShiftZ: -0.02,
  },
}

function roundedRectPoint(s, t, hx, hz, cr) {
  const r = Math.min(cr, Math.min(hx, hz) * 0.92)
  const ix = Math.max(0, hx - r)
  const iz = Math.max(0, hz - r)
  const px = s * hx
  const pz = t * hz
  const ax = Math.abs(px), az = Math.abs(pz)
  if (ax <= ix || az <= iz || r < 0.0001) return [px, pz]
  const cx = Math.min(1, (ax - ix) / r)
  const cz = Math.min(1, (az - iz) / r)
  const ux = cx * Math.sqrt(Math.max(0, 1 - 0.5 * cz * cz))
  const uz = cz * Math.sqrt(Math.max(0, 1 - 0.5 * cx * cx))
  return [(ix + ux * r) * Math.sign(px), (iz + uz * r) * Math.sign(pz)]
}

const capCache = new Map()

function keycapGeometry(width, depth, profileId, row, isSpace) {
  const key = `${Math.round(width * 100)}|${Math.round(depth * 100)}|${profileId}|${row}|${isSpace}`
  if (capCache.has(key)) return capCache.get(key)
  const s = SPECS[profileId] || SPECS.cherry
  const totalH = s.height * s.rowHeights[row]
  const pitch = isSpace ? 0.035 : s.rowPitches[row]
  const botHX = Math.max(0.32, (width - s.bottomMargin) * 0.5)
  const botHZ = Math.max(0.32, (depth - s.bottomMargin) * 0.5)
  const topHX = Math.max(0.22, botHX - s.topInsetX)
  const topHZ = Math.max(0.22, botHZ - s.topInsetZ)
  const botCR = Math.min(s.bottomCornerR, Math.min(botHX, botHZ) * 0.85)
  const topCR = Math.min(s.topCornerR, Math.min(topHX, topHZ) * 0.88)
  const nx = Math.max(8, Math.min(20, Math.round(width * 4) * 2))
  const nz = Math.max(8, Math.min(12, Math.round(depth * 4) * 2))

  function topY(sN, tN, z) {
    const tilt = (z - s.topShiftZ) * Math.tan(pitch)
    if (isSpace) {
      const archZ = (1 - tN * tN) * 0.042
      const archX = (1 - Math.abs(sN) ** 3) * 0.012
      return totalH + archZ + archX + tilt * 0.4
    }
    const r2X = Math.min(1, sN * sN)
    const r2Z = Math.min(1, tN * tN)
    const cyl = (1 - r2X) * (1 - 0.28 * r2Z)
    const sph = Math.max(0, 1 - (r2X * 0.78 + r2Z * 0.78))
    const scoop = cyl * s.dishCylindrical + sph * (1 - s.dishCylindrical)
    return totalH - s.dishDepth * scoop + tilt
  }

  const perim = []
  for (let j = nz; j >= 1; j--) perim.push([1, -1 + (2 * j) / nz])
  for (let i = nx; i >= 1; i--) perim.push([-1 + (2 * i) / nx, -1])
  for (let j = 0; j < nz; j++) perim.push([-1, -1 + (2 * j) / nz])
  for (let i = 0; i < nx; i++) perim.push([-1 + (2 * i) / nx, 1])
  const ring = perim.length

  const wallTop = Math.max(0.55, 1 - s.shoulderHeight / totalH)
  const stations = [
    [0, 0, 0], [0.04, 0.02, 0.004],
    [wallTop * 0.45, 0.36, s.wallBulge], [wallTop * 0.86, 0.72, s.wallBulge * 0.55],
    [wallTop + (1 - wallTop) * 0.42, 0.87, 0.008], [wallTop + (1 - wallTop) * 0.78, 0.955, 0.003],
    [1, 1, 0],
  ]

  const pos = []
  const uv = []
  const skirt = []
  const top = []
  stations.forEach(([hFrac, inset, bulge], idx) => {
    const hx = botHX + (topHX - botHX) * inset + bulge
    const hz = botHZ + (topHZ - botHZ) * inset + bulge
    const cr = botCR + (topCR - botCR) * inset
    const shiftZ = s.topShiftZ * inset
    for (const [ps, pt] of perim) {
      const [rx, rz0] = roundedRectPoint(ps, pt, hx, hz, cr)
      const rz = rz0 + shiftZ
      const rimY = topY(ps, pt, rz)
      const y = idx === stations.length - 1 ? rimY : totalH * hFrac + (rimY - totalH) * hFrac * hFrac
      pos.push(rx, y, rz)
      uv.push(ps * 0.5 + 0.5, hFrac)
    }
  })
  for (let r = 0; r < stations.length - 1; r++) {
    const a = r * ring, b = (r + 1) * ring
    for (let i = 0; i < ring; i++) {
      const n = (i + 1) % ring
      skirt.push(a + i, a + n, b + i, a + n, b + n, b + i)
    }
  }
  const topBase = pos.length / 3
  for (let j = 0; j <= nz; j++) {
    const tN = -1 + (2 * j) / nz
    for (let i = 0; i <= nx; i++) {
      const sN = -1 + (2 * i) / nx
      const [rx, rz0] = roundedRectPoint(sN, tN, topHX, topHZ, topCR)
      const rz = rz0 + s.topShiftZ
      pos.push(rx, topY(sN, tN, rz), rz)
      // Back edge (−z) is the top of the artwork; CanvasTexture flips Y, so v = 1 at the back.
      uv.push(i / nx, 1 - j / nz)
    }
  }
  const stride = nx + 1
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const p00 = topBase + j * stride + i
      const p10 = p00 + 1, p01 = p00 + stride, p11 = p01 + 1
      top.push(p00, p01, p10, p10, p01, p11)
    }
  }

  // Area-weighted smooth normals, then soften the shoulder seam like the app does.
  const count = pos.length / 3
  const nrm = new Float32Array(count * 3)
  const v = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3()
  for (const idx of [skirt, top]) {
    for (let k = 0; k + 2 < idx.length; k += 3) {
      const a = idx[k], b = idx[k + 1], d = idx[k + 2]
      const va = v(a)
      e1.subVectors(v(b), va)
      e2.subVectors(v(d), va)
      c.crossVectors(e1, e2)
      for (const q of [a, b, d]) {
        nrm[q * 3] += c.x
        nrm[q * 3 + 1] += c.y
        nrm[q * 3 + 2] += c.z
      }
    }
  }
  const unit = (i) => new THREE.Vector3(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]).normalize()
  const last = (stations.length - 1) * ring
  for (let k = 0; k < ring; k++) {
    const [ps, pt] = perim[k]
    const gi = Math.round((ps + 1) * 0.5 * nx)
    const gj = Math.round((pt + 1) * 0.5 * nz)
    const ti = topBase + gj * (nx + 1) + gi
    const si = last + k
    const blended = unit(si).multiplyScalar(0.45).add(unit(ti).multiplyScalar(0.55))
    const tn = unit(ti).multiplyScalar(0.8).add(blended.clone().multiplyScalar(0.2))
    nrm.set([blended.x, blended.y, blended.z], si * 3)
    nrm.set([tn.x, tn.y, tn.z], ti * 3)
  }
  for (let i = 0; i < count; i++) {
    const n = unit(i)
    if (n.lengthSq() < 1e-8) n.set(0, 1, 0)
    nrm.set([n.x, n.y, n.z], i * 3)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex([...skirt, ...top])
  geo.addGroup(0, skirt.length, 0)
  geo.addGroup(skirt.length, top.length, 1)
  geo.computeBoundingSphere()
  geo.userData.shared = true
  capCache.set(key, geo)
  return geo
}

// ─── Procedural textures (ProceduralMaterials.swift) ──────────────────────────

function valueNoise(seed) {
  const perm = new Uint8Array(512)
  let x = seed
  for (let i = 0; i < 256; i++) {
    x = (x * 1103515245 + 12345) & 0x7fffffff
    perm[i] = x & 255
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i]
  const fade = (t) => t * t * (3 - 2 * t)
  return (px, py, periodX, periodY) => {
    const x0 = Math.floor(px), y0 = Math.floor(py)
    const fx = fade(px - x0), fy = fade(py - y0)
    const h = (a, b) => perm[(perm[((a % periodX) + periodX) % periodX & 255] + (((b % periodY) + periodY) % periodY)) & 511] / 255
    const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
}

function fbm(noise, x, y, px, py, octaves) {
  let sum = 0, amp = 0.5, norm = 0, f = 1
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * f, y * f, px * f, py * f) * amp
    norm += amp
    amp *= 0.5
    f *= 2
  }
  return sum / norm
}

function pixelTexture(w, h, fill, maxAniso) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext("2d")
  const img = g.createImageData(w, h)
  fill(img.data, w, h)
  g.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAniso
  return tex
}

const woodCache = new Map()
function woodDiffuse(hex, maxAniso) {
  if (woodCache.has(hex)) return woodCache.get(hex)
  const [br, bg, bb] = hexRGB(hex).map((n) => n / 255)
  const warpN = valueNoise(223), fiberN = valueNoise(419), streakN = valueNoise(577)
  const tex = pixelTexture(384, 256, (px, w, h) => {
    for (let y = 0; y < h; y++) {
      const fy = y / h
      for (let x = 0; x < w; x++) {
        const fx = x / w
        const warp = fbm(warpN, fx * 2.5, fy * 10, 3, 10, 3)
        const wave = Math.sin((fy * 11 + warp * 3.2) * Math.PI * 2)
        const grain = (wave * 0.5 + 0.5) ** 1.55
        const fiber = fbm(fiberN, fx * 28, fy * 4, 28, 4, 2)
        const streak = streakN(fx * 4, fy * 22, 4, 22)
        const shade = 0.68 + grain * 0.42 + (fiber - 0.5) * 0.14 - (streak > 0.78 ? 0.14 : 0)
        const i = (y * w + x) * 4
        px[i] = Math.min(1, br * shade + 0.03 * grain) * 255
        px[i + 1] = Math.min(1, bg * shade * (0.96 + 0.05 * grain)) * 255
        px[i + 2] = Math.min(1, bb * shade * (0.9 + 0.06 * grain)) * 255
        px[i + 3] = 255
      }
    }
  }, maxAniso)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  woodCache.set(hex, tex)
  return tex
}

function deskWood(maxAniso) {
  const warpN = valueNoise(881), microN = valueNoise(947)
  const tex = pixelTexture(512, 512, (px, w, h) => {
    for (let y = 0; y < h; y++) {
      const fy = y / h
      const plank = Math.floor(y / 170)
      const edge = Math.min(y % 170, 170 - (y % 170))
      const seam = edge < 2 ? 0.93 : 1
      const tint = [0.99, 1.01, 0.98][plank % 3]
      for (let x = 0; x < w; x++) {
        const fx = x / w
        const warp = fbm(warpN, fx * 2 + plank * 0.7, fy * 6, 4, 6, 3)
        const ringV = Math.sin((fy * 12 + warp * 2.2 + plank * 1.9) * Math.PI * 2) * 0.5 + 0.5
        const micro = fbm(microN, fx * 22, fy * 5, 22, 5, 2)
        const s = (0.84 + ringV * 0.1 + (micro - 0.5) * 0.04) * seam * tint
        const i = (y * w + x) * 4
        px[i] = 0.81 * s * 255
        px[i + 1] = 0.69 * s * 255
        px[i + 2] = 0.54 * s * 255
        px[i + 3] = 255
      }
    }
  }, maxAniso)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(7, 5)
  return tex
}

const deskmatCache = new Map()
function deskmatTexture(style, maxAniso) {
  if (deskmatCache.has(style)) return deskmatCache.get(style)
  const W = 1536, H = 1024
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext("2d")
  const Y = (y) => H - y
  const band = (startY, c1, c2, end, color) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(-40, Y(startY))
    g.bezierCurveTo(c1[0], Y(c1[1]), c2[0], Y(c2[1]), end[0], Y(end[1]))
    g.lineTo(-40, Y(-40))
    g.closePath()
    g.fill()
  }
  const dark = style === "indigoNight"
  if (style === "oliveCurves") {
    g.fillStyle = "#ECE1CD"
    g.fillRect(0, 0, W, H)
    band(H * 0.92, [W * 0.25, H * 0.85], [W * 0.55, H * 0.38], [W * 0.62, -40], "#8AA374")
    band(H * 0.66, [W * 0.16, H * 0.6], [W * 0.35, H * 0.25], [W * 0.42, -40], "#668055")
    band(H * 0.42, [W * 0.1, H * 0.38], [W * 0.2, H * 0.12], [W * 0.26, -40], "#DFD1B8")
    g.fillStyle = "rgba(197,180,150,0.65)"
    g.beginPath()
    g.moveTo(W * 0.64, Y(H + 40))
    g.bezierCurveTo(W * 0.76, Y(H * 0.72), W * 0.9, Y(H * 0.56), W + 40, Y(H * 0.45))
    g.lineTo(W + 40, Y(H + 40))
    g.closePath()
    g.fill()
  } else if (style === "indigoNight") {
    const grad = g.createLinearGradient(0, 0, W, H)
    grad.addColorStop(0, "#2A3756")
    grad.addColorStop(1, "#1E2842")
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    g.fillStyle = "rgba(232,198,112,0.55)"
    const rnd = valueNoise(31)
    for (let i = 0; i < 90; i++) {
      g.beginPath()
      g.arc(rnd(i * 1.7, 0.3, 256, 256) * W, rnd(0.6, i * 2.3, 256, 256) * H, 1.5 + (i % 3), 0, Math.PI * 2)
      g.fill()
    }
  } else {
    const grad = g.createLinearGradient(0, 0, W, H)
    grad.addColorStop(0, "#EFE4D2")
    grad.addColorStop(1, "#E4D6BF")
    g.fillStyle = grad
    g.fillRect(0, 0, W, H)
    g.strokeStyle = "rgba(120,96,70,0.05)"
    g.lineWidth = 1
    for (let x = 0; x < W; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() }
    for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
  }
  g.strokeStyle = dark ? "rgba(0,0,0,0.25)" : "rgba(74,63,53,0.11)"
  g.lineWidth = 10
  g.beginPath()
  g.roundRect(8, 8, W - 16, H - 16, 28)
  g.stroke()
  g.strokeStyle = dark ? "rgba(200,184,148,0.32)" : "rgba(255,255,255,0.38)"
  g.lineWidth = 2.4
  g.setLineDash([7, 5])
  g.beginPath()
  g.roundRect(16, 16, W - 32, H - 32, 24)
  g.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAniso
  deskmatCache.set(style, tex)
  return tex
}

function environmentTexture() {
  const W = 512, H = 256
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext("2d")
  const grad = g.createLinearGradient(0, H, 0, 0)
  grad.addColorStop(0, "#B59C7E")
  grad.addColorStop(0.38, "#D6C4AA")
  grad.addColorStop(0.52, "#EAE2D4")
  grad.addColorStop(0.72, "#DCE6F4")
  grad.addColorStop(1, "#FFF5E2")
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  const glow = (cx, cy, rx, ry, color, a) => {
    g.save()
    g.translate(cx, H - cy)
    g.scale(1, ry / rx)
    const r = g.createRadialGradient(0, 0, 0, 0, 0, rx)
    r.addColorStop(0, rgba(color, a))
    r.addColorStop(1, rgba(color, 0))
    g.fillStyle = r
    g.fillRect(-rx, -rx, rx * 2, rx * 2)
    g.restore()
  }
  glow(W * 0.24, H * 0.76, W * 0.22, H * 0.18, "#FFFBF0", 0.95)
  glow(W * 0.78, H * 0.7, W * 0.2, H * 0.16, "#E4EEFF", 0.65)
  glow(W * 0.5, H * 0.92, W * 0.36, H * 0.09, "#FFF8EC", 0.55)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.mapping = THREE.EquirectangularReflectionMapping
  return tex
}

function contactShadowTexture() {
  const W = 512, H = 256
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext("2d")
  for (let i = 0; i < 22; i++) {
    const t = i / 21
    const ix = 8 + t * 44, iy = 8 + t * 32
    g.fillStyle = `rgba(13,13,13,${0.032 + t * 0.025})`
    g.beginPath()
    g.roundRect(ix, iy, W - ix * 2, H - iy * 2, Math.max(8, 36 * (1 - t * 0.55)))
    g.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ─── The stage ────────────────────────────────────────────────────────────────

function sceneKitDirection(pitch, yaw) {
  // SceneKit lights shine down their node's −Z; eulerAngles apply yaw, then pitch.
  return new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"))
}

function std(params) {
  return new THREE.MeshStandardMaterial(params)
}

export function createStage(canvas) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 0.86
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setClearColor(0xe5d7c1, 1)
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(environmentTexture()).texture
  scene.environmentIntensity = 0.62

  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 300)

  // Lights, as in KeyboardScene.buildEnvironment (SceneKit 1000 ≈ three.js π).
  const lightAt = (color, intensity, pitch, yaw) => {
    const light = new THREE.DirectionalLight(color, intensity)
    light.position.copy(sceneKitDirection(pitch, yaw).multiplyScalar(-30))
    scene.add(light, light.target)
    return light
  }
  const sun = lightAt(0xffe4be, 2.7, -0.92, 0.58)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 80
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 6
  scene.add(new THREE.AmbientLight(0xf2e8d8, 0.6))
  lightAt(0xcedcf5, 0.72, -0.68, -2.35)
  lightAt(0xfff1d6, 0.55, -0.42, 2.75)

  const content = new THREE.Group()
  scene.add(content)

  // Table and deskmat stay across rebuilds.
  const table = new THREE.Mesh(new THREE.BoxGeometry(170, 0.36, 120),
    std({ map: deskWood(aniso), roughness: 0.72 }))
  table.position.y = -0.78
  table.receiveShadow = true
  scene.add(table)
  const deskmatMat = std({ roughness: 0.92 })
  let deskmat = null
  let deskmatStyle = null

  const caseMat = new THREE.MeshPhysicalMaterial({ roughness: 0.54 })
  const plateMat = std({ color: 0x272320, roughness: 0.55, metalness: 0.35 })
  const housingMat = std({ color: 0x232225, roughness: 0.52 })
  const keys = new Map()
  let board = null
  let layoutInfo = null
  let signature = ""
  let lastCase = ""
  let lastSkin = ""

  function box(w, h, d, r, mat, x, y, z, parent) {
    const radius = Math.max(0.01, Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005))
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  function disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
      for (const m of mats) {
        if (m === caseMat || m === plateMat || m === housingMat || m === deskmatMat) continue
        if (m.map && m.userData.ownMap) m.map.dispose()
        m.dispose()
      }
    })
  }

  function rebuild(layout, theme) {
    if (board) {
      content.remove(board.root)
      disposeGroup(board.root)
    }
    keys.clear()
    const root = new THREE.Group()
    content.add(root)
    const { width: w, height: d, slots } = layout
    const cx = w / 2, cz = d / 2

    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.4, d + 2.4),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false }))
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.set(0.08, -0.435, 0.12)
    shadowPlane.renderOrder = 1
    root.add(shadowPlane)

    const tilt = new THREE.Group()
    tilt.rotation.x = 0.095
    tilt.position.y = 0.16
    root.add(tilt)

    const bezel = 0.46
    const outerW = w + bezel * 2, outerD = d + bezel * 2
    const innerW = w + 0.14, innerD = d + 0.14
    box(outerW - 0.06, 0.44, outerD - 0.06, 0.16, caseMat, 0, 0.02, 0, tilt)
    const footMat = std({ color: 0x24201e, roughness: 0.85 })
    for (const fx of [-outerW * 0.4, outerW * 0.4]) {
      for (const fz of [-outerD * 0.38, outerD * 0.38]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 24), footMat)
        foot.position.set(fx, -0.22, fz)
        tilt.add(foot)
      }
    }
    const wallH = 0.62, wallY = 0.4
    const topWallD = (outerD - innerD) * 0.5 + 0.06
    const sideWallW = (outerW - innerW) * 0.5 + 0.06
    box(outerW, wallH + 0.05, topWallD + 0.12, 0.12, caseMat, 0, wallY + 0.025, -(innerD + topWallD + 0.08) * 0.5, tilt)
    box(outerW, wallH - 0.07, topWallD, 0.12, caseMat, 0, wallY - 0.035, (innerD + topWallD) * 0.5 - 0.02, tilt)
    box(sideWallW, wallH, outerD - 0.04, 0.12, caseMat, -(innerW + sideWallW) * 0.5 + 0.02, wallY, 0, tilt)
    box(sideWallW, wallH, outerD - 0.04, 0.12, caseMat, (innerW + sideWallW) * 0.5 - 0.02, wallY, 0, tilt)
    box(innerW + 0.08, 0.14, innerD + 0.08, 0.02, plateMat, 0, 0.3, 0, tilt)

    const backZ = -(innerD + topWallD + 0.08) * 0.5
    box(0.85, 0.06, 0.11, 0.025, std({ color: 0xd5b16a, metalness: 0.88, roughness: 0.28 }),
      outerW * 0.34, wallY + wallH * 0.5 + 0.02, backZ, tilt)
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16),
      std({ color: 0xfff5d4, emissive: 0xffe39a, emissiveIntensity: 1.4 }))
    led.position.set(outerW * 0.44, wallY + wallH * 0.5 + 0.025, backZ)
    tilt.add(led)

    // USB-C plug and cable leaving the back-left corner.
    const plugX = -outerW * 0.42, cableZ = -outerD * 0.5 - 0.1
    const boot = std({ color: 0xeae2d6, roughness: 0.68 })
    box(0.4, 0.2, 0.52, 0.07, boot, plugX, 0.14, cableZ - 0.16, tilt)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.18, 20),
      std({ color: 0xcfc8be, metalness: 0.85, roughness: 0.25 }))
    collar.rotation.x = Math.PI / 2
    collar.position.set(plugX, 0.14, cableZ - 0.44)
    tilt.add(collar)
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 4.5, 16), boot)
    cord.rotation.set(Math.PI / 2, 0.22, 0, "YXZ")
    cord.position.set(plugX - 0.46, 0.04, cableZ - 2.68)
    cord.castShadow = true
    tilt.add(cord)

    // Keys.
    const housingGeo = new RoundedBoxGeometry(0.56, 0.24, 0.56, 2, 0.04)
    for (const slot of slots) {
      const group = new THREE.Group()
      const row = Math.max(0, Math.min(5, slot.row))
      const isSpace = slot.code === "Space"
      const geo = keycapGeometry(slot.w, slot.h, theme.profile, row, isSpace)
      const skirtMat = std({ roughness: 0.76 })
      const topMat = std({ roughness: 0.71, emissive: 0x000000 })
      topMat.userData.ownMap = true
      const cap = new THREE.Mesh(geo, [skirtMat, topMat])
      cap.castShadow = true
      cap.receiveShadow = true
      group.add(cap)
      if (slot.code === "KeyF" || slot.code === "KeyJ") {
        const s = SPECS[theme.profile] || SPECS.cherry
        const h = s.height * s.rowHeights[row]
        const barW = Math.min(0.26, Math.max(0.18, slot.w * 0.25))
        const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, barW, 4, 8), skirtMat)
        bar.rotation.z = Math.PI / 2
        const zOff = slot.h * 0.19 + s.topShiftZ
        bar.position.set(0, h - s.dishDepth * 0.45 + zOff * Math.tan(s.rowPitches[row]), zOff)
        group.add(bar)
      }
      const housing = new THREE.Mesh(housingGeo, housingMat)
      housing.position.y = -0.09
      group.add(housing)
      group.position.set(slot.x + slot.w / 2 - cx, 0.56, slot.y + slot.h / 2 - cz)
      group.userData = { code: slot.code, slot, down: false, y: 0.56, skirtMat, topMat }
      cap.userData.code = slot.code
      tilt.add(group)
      keys.set(slot.code, group)
    }

    addProps(root, w, d)

    if (deskmat) content.remove(deskmat)
    deskmat = new THREE.Mesh(new RoundedBoxGeometry(w + 10.5, 0.14, d + 8.2, 3, 0.06), deskmatMat)
    deskmat.position.set(0, -0.52, 0.2)
    deskmat.receiveShadow = true
    content.add(deskmat)

    const span = Math.max(w, d) + 8
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span })
    sun.shadow.camera.updateProjectionMatrix()
    board = { root, tilt }
    layoutInfo = { width: w, height: d }
  }

  function addProps(root, w, d) {
    // Wooden switch tray with spare keycaps behind the board.
    const tray = new THREE.Group()
    const trayW = Math.min(9.2, w * 0.52), trayD = 2.1
    const oak = woodDiffuse("#B58A5E", aniso)
    const oakMat = std({ map: oak, roughness: 0.66 })
    box(trayW, 0.16, trayD, 0.05, oakMat, 0, 0.08, 0, tray)
    const wallH = 0.85, wallT = 0.15
    const wall = (ww, ll, x, z) => box(ww, wallH, ll, 0.04, oakMat, x, wallH / 2, z, tray)
    wall(trayW, wallT, 0, -trayD / 2)
    wall(trayW, wallT, 0, trayD / 2)
    wall(wallT, trayD, -trayW / 2, 0)
    wall(wallT, trayD, trayW / 2, 0)
    wall(wallT * 0.8, trayD - 0.16, -trayW * 0.17, 0)
    wall(wallT * 0.8, trayD - 0.16, trayW * 0.17, 0)
    const spare = ["#F4C542", "#7A9872", "#C6B4E8", "#F3C6D3", "#EFE3CE", "#D65A42", "#F4EDE0"]
    for (let i = 0; i < 7; i++) {
      const cap = box(0.66, 0.42, 0.66, 0.12, std({ color: spare[i], roughness: 0.72 }),
        -trayW * 0.36 + i * trayW * 0.12, 0.36, i % 2 === 0 ? -0.28 : 0.25, tray)
      cap.rotation.set(((i % 3) - 1) * 0.15, i * 0.45, (((i + 1) % 3) - 1) * 0.12, "YXZ")
    }
    tray.position.set(w * 0.06, -0.45, -(d * 0.5) - 3.15)
    tray.rotation.y = 0.04
    root.add(tray)

    // Ceramic pot with a succulent rosette.
    const plant = new THREE.Group()
    const potMat = std({ color: 0xf5eee2, roughness: 0.72 })
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.35, 40), potMat)
    pot.position.y = 0.68
    pot.castShadow = true
    plant.add(pot)
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.09, 12, 40), potMat)
    lip.rotation.x = Math.PI / 2
    lip.position.y = 1.34
    plant.add(lip)
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 32),
      std({ color: 0x463529, roughness: 0.95 }))
    soil.position.y = 1.28
    plant.add(soil)
    const shades = ["#6B9667", "#7AA674", "#8BB682", "#5D875B"]
    const leafGeo = new THREE.SphereGeometry(0.42, 16, 12)
    for (let i = 0; i < 18; i++) {
      const t = i / 17
      const angle = i * 2.39996
      const ringR = 0.52 * (1 - t * 0.78)
      const tiltOut = 0.95 * (1 - t * 0.72)
      const leaf = new THREE.Mesh(leafGeo, std({ color: shades[i % 4], roughness: 0.68 }))
      leaf.scale.set(0.46 * (1 - t * 0.35), 0.18, 0.92 * (1 - t * 0.35))
      leaf.position.set(Math.cos(angle) * ringR, 1.42 + t * 0.46, Math.sin(angle) * ringR)
      leaf.rotation.set(Math.sin(angle) * tiltOut, -angle + Math.PI / 2, -Math.cos(angle) * tiltOut * 0.3, "YXZ")
      leaf.castShadow = true
      plant.add(leaf)
    }
    plant.position.set(w * 0.5 + 2.45, -0.45, -d * 0.5 - 1.35)
    root.add(plant)
  }

  function skin(theme, materialId) {
    const rough = materialId === "pbt" ? 0.76 : 0.26
    for (const group of keys.values()) {
      const { slot, skirtMat, topMat } = group.userData
      const colors = keyColors(slot.code, theme)
      skirtMat.color.set(colors.skirt)
      skirtMat.roughness = rough
      if (topMat.map) topMat.map.dispose()
      topMat.map = topTexture(slot, theme, materialId, colors, aniso)
      topMat.color.set(0xffffff)
      topMat.roughness = rough * 0.94
      topMat.emissive.set(blend(colors.ink, colors.top, 0.55))
      topMat.emissiveIntensity = group.userData.down ? 0.48 : 0
      topMat.needsUpdate = true
    }
  }

  function applyCase(cse) {
    caseMat.map = null
    caseMat.transparent = false
    caseMat.opacity = 1
    caseMat.color.set(cse.hex)
    caseMat.metalness = cse.metal
    caseMat.roughness = cse.rough
    caseMat.transmission = 0
    if (cse.id === "wood") {
      caseMat.map = woodDiffuse(cse.hex, aniso)
      caseMat.map.repeat.set(1.8, 1.4)
      caseMat.color.set(0xffffff)
      caseMat.roughness = 0.54
      plateMat.color.set(0x2b221b)
    } else if (cse.id === "aluminum") {
      caseMat.metalness = 0.82
      caseMat.roughness = 0.3
      plateMat.color.set(0x252428)
    } else if (cse.id === "acrylic" || cse.id === "polycarbonate") {
      caseMat.color.set(blend(cse.hex, "#FFFFFF", 0.25))
      caseMat.transparent = true
      caseMat.opacity = cse.id === "acrylic" ? 0.76 : 0.84
      caseMat.roughness = cse.id === "acrylic" ? 0.16 : 0.36
      plateMat.color.set(cse.id === "acrylic" ? 0xcbb58a : 0xe6dfd2)
    } else if (cse.id === "brass") {
      caseMat.metalness = 0.92
      caseMat.roughness = 0.24
      plateMat.color.set(0xa9893c)
    } else {
      caseMat.metalness = 0
      caseMat.roughness = 0.44
      plateMat.color.set(0x2f2b28)
    }
    caseMat.needsUpdate = true
  }

  // Camera: the app's 45° preset, orbiting like SceneKit's turntable controller.
  // Aimed a little in front of the board so it sits above the parts dock.
  const target = new THREE.Vector3(0, 0.3, 0.1)
  const orbit = { yaw: 0, pitch: 0, dist: 20 }
  const goal = { yaw: 0, pitch: 0 }
  function framePreset() {
    if (!layoutInfo) return
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
    const aspect = Math.max(0.6, camera.aspect)
    const fit = Math.max((layoutInfo.width + 2.8) / (2 * tanHalf * aspect), (layoutInfo.height + 4.8) / (2 * tanHalf))
    const dir = new THREE.Vector3(-0.12, 0.78, 0.62).normalize()
    const docked = canvas.clientWidth > 860
    orbit.dist = fit * (docked ? 1.22 : 1.08)
    target.set(0, 0.3, docked ? 1.15 : 0.35)
    goal.yaw = orbit.yaw = Math.atan2(dir.x, dir.z)
    goal.pitch = orbit.pitch = Math.asin(dir.y)
    placeCamera()
  }
  function placeCamera() {
    const cp = Math.cos(orbit.pitch)
    camera.position.set(
      target.x + Math.sin(orbit.yaw) * cp * orbit.dist,
      target.y + Math.sin(orbit.pitch) * orbit.dist,
      target.z + Math.cos(orbit.yaw) * cp * orbit.dist,
    )
    camera.lookAt(target)
  }

  let dirty = true

  function apply(layout, build) {
    const theme = themes.find((t) => t.id === build.themeId) || themes[0]
    const cse = cases.find((c) => c.id === build.caseId) || cases[1]
    const sig = `${layout.id || layout.slots.length}|${theme.profile}`
    if (sig !== signature) {
      rebuild(layout, theme)
      signature = sig
      lastSkin = ""
      framePreset()
    }
    const skinKey = `${theme.id}|${build.material}`
    if (skinKey !== lastSkin) {
      skin(theme, build.material)
      lastSkin = skinKey
    }
    if (cse.id !== lastCase) {
      applyCase(cse)
      lastCase = cse.id
    }
    if (theme.deskmat !== deskmatStyle) {
      deskmatMat.map = deskmatTexture(theme.deskmat, aniso)
      deskmatMat.needsUpdate = true
      deskmatStyle = theme.deskmat
    }
    housingMat.color.set(switchHousing[build.switchId] || "#2B2624")
    dirty = true
  }

  function press(code, down) {
    const group = keys.get(code)
    if (!group) return
    group.userData.down = down
    group.userData.topMat.emissiveIntensity = down ? 0.48 : 0
    dirty = true
  }

  // Web only: where a key sits on the canvas, in CSS pixels, so the page can draw a ripple there.
  const projected = new THREE.Vector3()
  function screenOf(code) {
    const group = keys.get(code)
    if (!group) return null
    group.getWorldPosition(projected).project(camera)
    return {
      x: (projected.x + 1) / 2 * canvas.clientWidth,
      y: (1 - projected.y) / 2 * canvas.clientHeight,
    }
  }

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    framePreset()
    dirty = true
  }

  const ray = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  function codeAt(event) {
    if (!board) return null
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    ray.setFromCamera(pointer, camera)
    for (const hit of ray.intersectObjects(board.tilt.children, true)) {
      let obj = hit.object
      while (obj && !obj.userData.code) obj = obj.parent
      if (obj) return obj.userData.code
    }
    return null
  }

  // Drag empty space to orbit; a press on a key never orbits.
  let dragging = false
  let moved = 0
  let lastX = 0, lastY = 0
  canvas.addEventListener("pointerdown", (e) => {
    moved = 0
    if (codeAt(e)) return
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return
    const dx = e.clientX - lastX, dy = e.clientY - lastY
    moved += Math.abs(dx) + Math.abs(dy)
    lastX = e.clientX
    lastY = e.clientY
    goal.yaw -= dx * 0.006
    goal.pitch = Math.max((8 * Math.PI) / 180, Math.min((88 * Math.PI) / 180, goal.pitch + dy * 0.004))
    dirty = true
  })
  const endDrag = () => { dragging = false }
  canvas.addEventListener("pointerup", endDrag)
  canvas.addEventListener("pointercancel", endDrag)

  // Render only while something moves, and never while the stage is off screen.
  let visible = true
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) dirty = true
  }).observe(canvas)

  let last = performance.now()
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (visible) {
      let moving = false
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 14)
      if (Math.abs(goal.yaw - orbit.yaw) > 1e-4 || Math.abs(goal.pitch - orbit.pitch) > 1e-4) {
        orbit.yaw += (goal.yaw - orbit.yaw) * ease
        orbit.pitch += (goal.pitch - orbit.pitch) * ease
        placeCamera()
        moving = true
      }
      for (const group of keys.values()) {
        const goalY = group.userData.down ? 0.42 : 0.56
        const diff = goalY - group.userData.y
        if (Math.abs(diff) > 1e-4) {
          const tau = group.userData.down ? 0.012 : 0.03
          group.userData.y = reduced ? goalY : group.userData.y + diff * (1 - Math.exp(-dt / tau))
          group.position.y = group.userData.y
          moving = true
        }
      }
      if (dirty || moving) {
        renderer.render(scene, camera)
        dirty = false
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)

  return { apply, press, resize, codeAt, screenOf, moved: () => moved }
}
