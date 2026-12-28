# ZINK Studio

ZINK Studio is a local-first photo preparation tool for 2 × 3 inch ZINK printers, with a current focus on Xiaomi/Mijia-compatible printing workflows.

The app runs entirely in the browser. Photos, adjustments and profiles are not uploaded to a backend.

## Features

- Local image import and JPEG/PNG export
- Presets and basic tone, color and ZINK optimization controls
- 2 × 3 portrait and 3 × 2 landscape crop modes
- Before/after preview and image histogram
- Batch queue and ZIP export
- Approximate calibration workflow
- PWA/offline support
- Desktop and mobile layouts
- Translucent panels and touch controls inspired by [Liquid Glass](https://github.com/bilalgursen/liquid-glass)

## Install on iPhone and use offline

Open the site once while online, then use Chrome's menu to choose **Add to Home Screen**. If your Chrome version does not offer that action, open the same URL in Safari and use **Share → Add to Home Screen**. Launch the new home-screen icon for the app-style, standalone view.

The app shell and processing code are cached by the service worker after the first successful online load, so photo editing can then run offline. Photos stay in memory only and are not retained after the page is closed.

Every imported photo starts in Auto Optimize and is automatically set to portrait or landscape based on which orientation crops less. The initial crop is centered, can be repositioned by touch, and always preserves the paper's 2:3 physical aspect. Export is 626 × 939 pixels in portrait or 939 × 626 in landscape, nominally 313 PPI with square pixels. The preliminary 313 × 400 DPI printer figure is shown separately; it is not asserted as a verified native image raster, and Xiaomi Home may resample the exported image.

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite.

## Build

```bash
npm run build
npm test
```

The production build is written to `dist/`.

## Deploy to GitHub Pages

GitHub Pages is currently configured to serve the `main` branch root. `npm run build` therefore generates the production app in `dist/` and copies its static files to the repository root for Pages. The source entrypoint for Vite is `app.html`; `index.html` at the repository root is the generated deployable page. The Vite base path is `/zink-studio/`.

## Printer specifications

The app distinguishes physical print size, PPI and DPI. It does not claim a laboratory-calibrated printer gamut.

The user-visible export presets are practical compatibility targets, not a substitute for device calibration. The default approximate profile is explicitly labeled as uncalibrated.

Useful source areas:

- Xiaomi/Mijia product pages and user manuals
- ZINK product and paper documentation
- The USB/transfer/export behavior of Xiaomi Home on the target mobile platform

Before using a 313/400 DPI or physical-size claim in a deployed release, confirm the exact printer model and its official specifications.
