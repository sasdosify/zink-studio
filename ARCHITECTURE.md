# Architecture

ZINK Studio is a local-first Vite/React/TypeScript application.

## Modules

- `src/processing.ts`: preset definitions, pixel processing, histogram, crop and export helpers
- `src/App.tsx`: editor UI, queue, calibration, batch and mobile surfaces
- PWA: generated service worker and web manifest
- GitHub Actions: static build and deployment

## Processing model

Processing is based on Float32-compatible browser math and Canvas2D pixel buffers. The current pipeline applies exposure and gamma, contrast, luminance-preserving saturation, vibrance, temperature/tint and a restrained ZINK heuristic.

The ZINK heuristic is approximate and does not claim measured gamut, ICC or print-response values.

## Non-destructive workflow

The original `HTMLCanvasElement` remains in memory. Adjustments are stored separately and regenerated for previews and exports. Full-resolution exports recreate the crop and processing pipeline from the original source.
