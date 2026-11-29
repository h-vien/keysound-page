const letters1 = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP"]
const letters2 = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL"]
const letters3 = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM"]
const digits = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"]

function k(codes) {
  return codes.map((code) => [code, 1])
}

function makeBuilder() {
  const slots = []
  let maxX = 0
  let maxY = 0
  function row(y, items, rowIndex, x0 = 0, height = 1) {
    let x = x0
    for (const [code, w] of items) {
      if (code) {
        slots.push({ code, x, y, w, h: height, row: rowIndex })
        maxX = Math.max(maxX, x + w)
        maxY = Math.max(maxY, y + height)
      }
      x += w
    }
  }
  function mainBlock(top, startY, rowOffset, shiftRightWidth = 2.75, bottomRow = true) {
    row(startY, [[top, 1], ...k(digits), ["Minus", 1], ["Equal", 1], ["Backspace", 2]], rowOffset)
    row(startY + 1, [["Tab", 1.5], ...k(letters1), ["BracketLeft", 1], ["BracketRight", 1], ["Backslash", 1.5]], rowOffset + 1)
    row(startY + 2, [["CapsLock", 1.75], ...k(letters2), ["Semicolon", 1], ["Quote", 1], ["Enter", 2.25]], rowOffset + 2)
    row(startY + 3, [["ShiftLeft", 2.25], ...k(letters3), ["Comma", 1], ["Period", 1], ["Slash", 1], ["ShiftRight", shiftRightWidth]], rowOffset + 3)
    if (bottomRow) {
      row(startY + 4, [
        ["ControlLeft", 1.25], ["MetaLeft", 1.25], ["AltLeft", 1.25], ["Space", 6.25],
        ["AltRight", 1.25], ["MetaRight", 1.25], ["ContextMenu", 1.25], ["ControlRight", 1.25],
      ], rowOffset + 4)
    }
  }
  return {
    slots,
    row,
    mainBlock,
    size() { return { width: maxX, height: maxY } },
    setSize(w, h) { maxX = w; maxY = h },
  }
}

export function layout(id) {
  const b = makeBuilder()
  if (id === "sixty") b.mainBlock("Escape", 0, 0)
  if (id === "sixtyFive") {
    b.mainBlock("Escape", 0, 0, 1.75, false)
    b.slots.push({ code: "Delete", x: 15, y: 0, w: 1, h: 1, row: 0 })
    b.slots.push({ code: "PageUp", x: 15, y: 1, w: 1, h: 1, row: 1 })
    b.slots.push({ code: "PageDown", x: 15, y: 2, w: 1, h: 1, row: 2 })
    b.slots.push({ code: "ArrowUp", x: 14, y: 3, w: 1, h: 1, row: 3 })
    b.slots.push({ code: "End", x: 15, y: 3, w: 1, h: 1, row: 3 })
    b.row(4, [
      ["ControlLeft", 1.25], ["AltLeft", 1.25], ["MetaLeft", 1.25], ["Space", 6.25],
      ["AltRight", 1], ["ControlRight", 1], [null, 1], ["ArrowLeft", 1], ["ArrowDown", 1], ["ArrowRight", 1],
    ], 4)
    b.setSize(16, 5)
  }
  if (id === "seventyFive") {
    const fRow = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"]
    b.row(0, [["Escape", 1], ...k(fRow), ["PrintScreen", 1], ["Delete", 1], ["Insert", 1]], 0)
    const y0 = 1.25
    b.row(y0, [["Backquote", 1], ...k(digits), ["Minus", 1], ["Equal", 1], ["Backspace", 2], ["Home", 1]], 1)
    b.row(y0 + 1, [["Tab", 1.5], ...k(letters1), ["BracketLeft", 1], ["BracketRight", 1], ["Backslash", 1.5], ["PageUp", 1]], 2)
    b.row(y0 + 2, [["CapsLock", 1.75], ...k(letters2), ["Semicolon", 1], ["Quote", 1], ["Enter", 2.25], ["PageDown", 1]], 3)
    b.row(y0 + 3, [["ShiftLeft", 2.25], ...k(letters3), ["Comma", 1], ["Period", 1], ["Slash", 1], ["ShiftRight", 1.75], ["ArrowUp", 1], ["End", 1]], 4)
    b.row(y0 + 4, [
      ["ControlLeft", 1.25], ["MetaLeft", 1.25], ["AltLeft", 1.25], ["Space", 6.25],
      ["AltRight", 1], ["ControlRight", 1], [null, 1], ["ArrowLeft", 1], ["ArrowDown", 1], ["ArrowRight", 1],
    ], 5)
    b.setSize(16, y0 + 5)
  }
  if (id === "tkl" || id === "full") {
    const fk = (names) => names.map((code) => [code, 1])
    const items = [["Escape", 1], [null, 1], ...fk(["F1", "F2", "F3", "F4"]), [null, 0.5], ...fk(["F5", "F6", "F7", "F8"]), [null, 0.5], ...fk(["F9", "F10", "F11", "F12"]), [null, 0.25], ...fk(["PrintScreen", "ScrollLock", "Pause"])]
    b.row(0, items, 0)
    const y0 = 1.5
    b.mainBlock("Backquote", y0, 1)
    const nx = 15.25
    b.row(y0, fk(["Insert", "Home", "PageUp"]), 1, nx)
    b.row(y0 + 1, fk(["Delete", "End", "PageDown"]), 2, nx)
    b.row(y0 + 3, fk(["ArrowUp"]), 4, nx + 1)
    b.row(y0 + 4, fk(["ArrowLeft", "ArrowDown", "ArrowRight"]), 5, nx)
    if (id === "full") {
      const px = 18.5
      b.row(y0, fk(["NumLock", "NumpadDivide", "NumpadMultiply", "NumpadSubtract"]), 1, px)
      b.row(y0 + 1, fk(["Numpad7", "Numpad8", "Numpad9"]), 2, px)
      b.row(y0 + 2, fk(["Numpad4", "Numpad5", "Numpad6"]), 3, px)
      b.row(y0 + 3, fk(["Numpad1", "Numpad2", "Numpad3"]), 4, px)
      b.row(y0 + 4, [["Numpad0", 2], ["NumpadDecimal", 1]], 5, px)
      b.slots.push({ code: "NumpadAdd", x: px + 3, y: y0 + 1, w: 1, h: 2, row: 2 })
      b.slots.push({ code: "NumpadEnter", x: px + 3, y: y0 + 3, w: 1, h: 2, row: 4 })
      b.setSize(22.5, y0 + 5)
    } else {
      b.setSize(18.25, y0 + 5)
    }
  }
  const size = b.size()
  return { id, slots: b.slots, width: size.width, height: size.height }
}

const legends = {
  Escape: "esc", Backspace: "delete", Tab: "tab", CapsLock: "caps", Enter: "return", NumpadEnter: "enter",
  ShiftLeft: "shift", ShiftRight: "shift", ControlLeft: "ctrl", ControlRight: "ctrl",
  AltLeft: "opt", AltRight: "opt", MetaLeft: "cmd", MetaRight: "cmd", ContextMenu: "menu", Space: "",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  PrintScreen: "prt", ScrollLock: "scr", Pause: "pau", Insert: "ins", Delete: "del",
  Home: "home", End: "end", PageUp: "pg↑", PageDown: "pg↓", NumLock: "num",
  NumpadDivide: "/", NumpadMultiply: "*", NumpadSubtract: "−", NumpadAdd: "+", NumpadDecimal: ".",
}

export function legend(code) {
  if (legends[code] !== undefined) return legends[code]
  if (code.startsWith("Key")) return code.slice(3)
  if (code.startsWith("Digit")) return code.slice(5)
  if (code.startsWith("F") && code.length <= 3) return code
  if (code.startsWith("Numpad")) return code.slice(6)
  if (code === "Minus") return "-"
  if (code === "Equal") return "="
  if (code === "BracketLeft") return "["
  if (code === "BracketRight") return "]"
  if (code === "Backslash") return "\\"
  if (code === "Semicolon") return ";"
  if (code === "Quote") return "'"
  if (code === "Comma") return ","
  if (code === "Period") return "."
  if (code === "Slash") return "/"
  if (code === "Backquote") return "`"
  return code
}
