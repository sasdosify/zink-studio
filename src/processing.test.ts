// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { autoPrintOrientation, defaultAdjustments, applyPreset, cropCanvas, printTarget, presets } from './processing'

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: () => ({
    drawImage: () => undefined,
    fillRect: () => undefined,
  }),
})

describe('ZINK Studio processing', () => {
  it('keeps neutral adjustments intact', () => {
    expect(defaultAdjustments.exposure).toBe(0)
    expect(defaultAdjustments.contrast).toBe(0)
    expect(defaultAdjustments.saturation).toBe(0)
  })

  it('returns a complete adjustment set for presets', () => {
    const portrait = applyPreset(defaultAdjustments, presets.Portrait)
    expect(portrait.exposure).toBe(0.03)
    expect(portrait.shadows).toBe(8)
    expect(portrait.zink).toBe(45)
  })

  it('creates a square-pixel print raster matching the 2:3 paper aspect', () => {
    const source = document.createElement('canvas')
    source.width = 300
    source.height = 200
    const portrait = cropCanvas(source, 1, 0, 0, 'portrait')
    const landscape = cropCanvas(source, 1, 0, 0, 'landscape')
    expect(printTarget('portrait')).toEqual({ width: 626, height: 939 })
    expect(portrait.width).toBe(626)
    expect(portrait.height).toBe(939)
    expect(portrait.width / portrait.height).toBeCloseTo(2 / 3)
    expect(landscape.width / landscape.height).toBeCloseTo(3 / 2)
  })

  it('chooses the print orientation that crops least', () => {
    expect(autoPrintOrientation(600, 900)).toBe('portrait')
    expect(autoPrintOrientation(1600, 900)).toBe('landscape')
  })
})
