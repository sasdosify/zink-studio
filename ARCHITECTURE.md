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

On import, the crop engine selects portrait or landscape by estimating which 2:3 paper orientation discards less of the source. It center-fills the crop, allows pointer/touch repositioning and exports a 626 × 939 portrait or 939 × 626 landscape raster. The nominal 313 PPI raster uses square pixels to retain the paper aspect; the preliminary 313 × 400 printer DPI is displayed separately because Xiaomi Home may resample the image.

## Non-destructive workflow

The original `HTMLCanvasElement` remains in memory. Adjustments are stored separately and regenerated for previews and exports. Full-resolution exports recreate the crop and processing pipeline from the original source.
