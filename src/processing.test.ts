// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { defaultAdjustments, applyPreset, cropCanvas, presets } from './processing'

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

  it('preserves print proportions in crop engine', () => {
    const source = document.createElement('canvas')
    source.width = 300
    source.height = 200
    const portrait = cropCanvas(source, 1, 0, 0, 'portrait')
    const landscape = cropCanvas(source, 1, 0, 0, 'landscape')
    expect(portrait.width / portrait.height).toBeCloseTo(2 / 3)
    expect(landscape.width / landscape.height).toBeCloseTo(3 / 2)
  })
})
