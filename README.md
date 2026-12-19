# Keysound website

The download page for [Keysound](https://github.com/h-vien/keysound-page/releases/latest), a macOS menu-bar
app: build a mechanical keyboard, hear it, and play that sound while you type on your real keyboard.

The page is the demo: a 3D keyboard you can press, with the same recordings and part ratios as the app.

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Deploy

Every push to `main` is checked and published to GitHub Pages by `.github/workflows/deploy.yml`.
Pull requests run the checks only.

The **Download for macOS** button points at `releases/latest/download/Keysound-Lite.dmg` in this repo.
The app's release workflow attaches the signed, notarized DMG to a release here under that name.

## Credits

Key recordings are Keysound packs, MIT license: see `THIRD_PARTY_LICENSES.md` and `packs/*/LICENSE.txt`.
3D rendering uses [three.js](https://threejs.org) (MIT), vendored in `vendor/`.
