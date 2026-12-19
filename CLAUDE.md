# Keysound website — guide for Claude

Static download page for the Keysound macOS app: plain HTML/CSS/JS, no framework, no build step.
Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

- Visual language comes from `DESIGN.md` (cream paper, sage, rounded type). Use its tokens; don't invent new colours.
- `catalog.js`, `layouts.js` and `scene.js` mirror data and rendering from the app's private repo
  (`Sources/KeysoundCore`, `Sources/Keysound/KeyboardScene.swift`, `KeycapAsset.swift`, `KeycapArtwork.swift`);
  when presets change there, update these too.
- `vendor/` and `packs/` are third-party/bundled assets — don't edit. `packs/` are Keysound MIT packs:
  keep their `LICENSE.txt` files and `Keysound_LICENSE.txt`.
- The download button links `releases/latest/download/Keysound-Lite.dmg` of this repo. `.github/workflows/release.yml`
  builds it: pushing a `v0.2.0+3` tag in the private app repo sends a `release-dmg` dispatch here, and the
  workflow checks out that tag, signs, notarizes and publishes the DMG. This repo is public, so its logs
  must never print commit subjects or source.
- Verify by serving the folder (`python3 -m http.server`) and opening it at desktop and ~400 px widths;
  check the language toggle. Opening `index.html` from disk does not work (ES modules).
