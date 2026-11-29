---
name: Keysound
description: Cozy mechanical-keyboard builder, cream paper and sage, shared by the Mac app and the website.
colors:
  cream: "#F4EBDD"
  paper: "#FBF6EC"
  desk: "#E5D7C1"
  sage: "#A9C7A0"
  sage-deep: "#547A5C"
  butter: "#F2C94C"
  lilac: "#B9A6E0"
  wood: "#8A5A3B"
  ink: "#4A3F35"
  ink-soft: "#6E6256"
  on-accent: "#FFFCF5"
typography:
  display:
    fontFamily: "ui-rounded, SF Pro Rounded, Nunito, sans-serif"
    fontSize: "clamp(1.25rem, 2.1vw, 1.7rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  section:
    fontFamily: "ui-rounded, SF Pro Rounded, Nunito, sans-serif"
    fontSize: "clamp(2rem, 3.4vw, 3.25rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  body:
    fontFamily: "ui-rounded, SF Pro Rounded, Nunito, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  label:
    fontFamily: "ui-rounded, SF Pro Rounded, Nunito, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "normal"
rounded:
  card: "22px"
  stage: "22px"
  pill: "999px"
  swatch: "50%"
spacing:
  page: "22px"
  tray: "14px"
  chip: "6px"
components:
  button-download:
    backgroundColor: "{colors.sage-deep}"
    textColor: "{colors.on-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  button-download-hover:
    backgroundColor: "#4C7054"
    textColor: "{colors.on-accent}"
  chip:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 10px"
  chip-selected:
    backgroundColor: "{colors.sage-deep}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
  tray:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.tray}"
---

## Overview

Keysound looks like a desk where you build a keyboard. The Mac app and the website share one system: cream paper, sage controls, rounded type, and a physical keyboard as the main object. The website's first screen is that builder. You press a key and hear the recording.

## Colors

Cream `#F4EBDD` is the page. Paper `#FBF6EC` is the parts tray. The 3D stage is the app's desk, `#E5D7C1`, with a wood table and a cloth mat. Sage `#547A5C` carries white labels on download and selected chips; it is one step darker than the app's `#5F8A68` so the type clears 4.5:1. Sage `#A9C7A0` stays the soft fill. Ink `#4A3F35` is text. Ink soft `#6E6256` is hints. Butter, lilac, and wood are the app's accent notes, used on themes and the wooden case, not as a second UI chrome.

Keycap themes keep the app's own hex values. They recolor the 3D caps. They are content, not chrome.

## Typography

The face is the system rounded font, `ui-rounded`, the same voice as the Mac app. The page heading sits in the builder's top bar: heavy, tight tracking, and short, so the keyboard keeps the screen. Sections below the builder (the parts table, the first-run steps, privacy, the download) take the larger section size, same weight and tracking. Tray labels are 13px bold. Chip titles are 12px. Hints are 9–12px in ink soft. Nothing is set in monospace.

## Elevation

One shadow: `0 3px 8px rgba(0, 0, 0, 0.06)`, offset down, used on the tray, the language switch, and the status pill. Cards do not also take a border. The 3D keyboard casts its own soft shadow on the desk.

## Components

Download and selected chips are sage capsules with white type. Unselected chips are cream capsules with a hairline. Theme choices are round swatches, not a second chip style. Sliders use the sage accent. The status line is a paper pill over the stage.

## Shapes

Cards and the stage use 22px continuous corners, matching the app's paper cards. Controls are pills. Swatches are circles.

## Do's and Don'ts

Do keep the keyboard as the thing you press. Do use the app's part names and theme colors. Do keep English and Vietnamese on the same controls.

Don't replace the cream desk with a dark marketing theme. Don't add a second accent system on top of sage. Don't describe the sound with a row of icon cards.
