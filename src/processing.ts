export type Adjustments = {
  exposure: number
  brightness: number
  contrast: number
  gamma: number
  saturation: number
  vibrance: number
  temperature: number
  tint: number
  highlights: number
  shadows: number
  blacks: number
  whites: number
  sharpness: number
  zink: number
}

export const defaultAdjustments: Adjustments = {
  exposure: 0, brightness: 0, contrast: 0, gamma: 1, saturation: 0,
  vibrance: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0,
  blacks: 0, whites: 0, sharpness: 0, zink: 55,
}

export const PRINT_MEDIA = {
  widthInches: 2,
  heightInches: 3,
  widthMm: 50.8,
  heightMm: 76.2,
  hardwareDpi: '313 × 400 (предварительно)',
  targetPpi: 313,
} as const

export function printTarget(orientation: 'portrait' | 'landscape') {
  const width = Math.round(PRINT_MEDIA.widthInches * PRINT_MEDIA.targetPpi)
  const height = Math.round(PRINT_MEDIA.heightInches * PRINT_MEDIA.targetPpi)
  return orientation === 'portrait'
    ? { width, height }
    : { width: height, height: width }
}

export function autoPrintOrientation(width: number, height: number): 'portrait' | 'landscape' {
  const aspect = width / height
  const cropLoss = (target: number) => 1 - Math.min(aspect / target, target / aspect)
  return cropLoss(2 / 3) <= cropLoss(3 / 2) ? 'portrait' : 'landscape'
}

export const presets: Record<string, Partial<Adjustments>> = {
  'Auto Optimize': { exposure: 0.08, contrast: 8, shadows: 10, highlights: -8, saturation: 4, vibrance: 8, sharpness: 8, zink: 55 },
  Natural: { contrast: 4, saturation: -2, vibrance: 4, highlights: -4, zink: 35 },
  Portrait: { exposure: 0.03, contrast: 3, saturation: -4, vibrance: 2, shadows: 8, highlights: -4, sharpness: 5, zink: 45 },
  Landscape: { contrast: 10, saturation: 8, vibrance: 10, highlights: -6, shadows: 8, sharpness: 12, zink: 60 },
  'Night Photo': { exposure: 0.12, contrast: 6, shadows: 18, highlights: -12, saturation: 2, sharpness: 4, zink: 65 },
  'High Detail': { contrast: 8, shadows: 5, highlights: -5, sharpness: 18, zink: 55 },
  Vivid: { saturation: 12, vibrance: 16, contrast: 8, highlights: -6, zink: 50 },
  'Soft Colors': { saturation: -8, vibrance: -4, contrast: -3, highlights: 4, zink: 35 },
  'Black & White': { saturation: -100, contrast: 8, shadows: 4, zink: 45 },
  Vintage: { temperature: 8, tint: 3, saturation: -12, contrast: 5, highlights: -8, zink: 40 },
  'Low Light Recovery': { exposure: 0.18, contrast: 4, shadows: 22, highlights: -16, saturation: 4, sharpness: 3, zink: 70 },
  Custom: {},
}

export function applyPreset(base: Adjustments, preset: Partial<Adjustments>): Adjustments {
  return { ...defaultAdjustments, ...preset, zink: preset.zink ?? base.zink }
}

export function processImage(
  source: HTMLCanvasElement,
  adjustments: Adjustments,
  previewWidth = source.width,
  previewHeight = source.height,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = previewWidth
  canvas.height = previewHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas
  ctx.drawImage(source, 0, 0, previewWidth, previewHeight)
  const image = ctx.getImageData(0, 0, previewWidth, previewHeight)
  const d = image.data
  const exposure = Math.pow(2, adjustments.exposure)
  const contrast = (100 + adjustments.contrast) / 100
  const saturation = (100 + adjustments.saturation) / 100
  const vibrance = adjustments.vibrance / 100
  const temperature = adjustments.temperature
  const gamma = Math.max(0.2, adjustments.gamma)
  const zink = adjustments.zink / 100

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] / 255
    let g = d[i + 1] / 255
    let b = d[i + 2] / 255

    r = Math.pow(Math.max(0, r * exposure), 1 / gamma)
    g = Math.pow(Math.max(0, g * exposure), 1 / gamma)
    b = Math.pow(Math.max(0, b * exposure), 1 / gamma)

    r = (r - 0.5) * contrast + 0.5
    g = (g - 0.5) * contrast + 0.5
    b = (b - 0.5) * contrast + 0.5

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const currentSaturation = max - min
    const satBoost = saturation + vibrance * (1 - currentSaturation)
    r = luminance + (r - luminance) * satBoost
    g = luminance + (g - luminance) * satBoost
    b = luminance + (b - luminance) * satBoost

    r += temperature * 0.012
    b -= temperature * 0.012
    g += adjustments.tint * 0.004

    // Heuristic ZINK midpoint shaping: reduce extreme contrast only in approximate gamut shadows.
    const zinkSoftening = zink * 0.018
    r = r + (luminance - r) * zinkSoftening
    g = g + (luminance - g) * zinkSoftening
    b = b + (luminance - b) * zinkSoftening

    d[i] = Math.round(Math.min(255, Math.max(0, r * 255)))
    d[i + 1] = Math.round(Math.min(255, Math.max(0, g * 255)))
    d[i + 2] = Math.round(Math.min(255, Math.max(0, b * 255)))
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

export function histogram(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return new Array(256).fill(0)
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const bins = new Array<number>(256).fill(0)
  const stride = Math.max(1, Math.floor(data.length / 40000 / 4))
  for (let i = 0; i < data.length; i += 4 * stride) {
    bins[Math.round((data[i] + data[i + 1] + data[i + 2]) / 3)]++
  }
  return bins
}

export function cropCanvas(
  source: HTMLCanvasElement,
  zoom: number,
  offsetX: number,
  offsetY: number,
  orientation: 'portrait' | 'landscape',
): HTMLCanvasElement {
  const output = document.createElement('canvas')
  const target = printTarget(orientation)
  output.width = target.width
  output.height = target.height
  const ctx = output.getContext('2d')
  if (!ctx) return output
  const boxWidth = output.width
  const boxHeight = output.height
  const sourceRatio = source.width / source.height
  let dw = boxWidth * zoom
  let dh = dw / sourceRatio
  if (dh < boxHeight * zoom) {
    dh = boxHeight * zoom
    dw = dh * sourceRatio
  }
  const safeOffsetX = Math.max(-Math.max(0, (dw - boxWidth) / 2), Math.min(offsetX, Math.max(0, (dw - boxWidth) / 2)))
  const safeOffsetY = Math.max(-Math.max(0, (dh - boxHeight) / 2), Math.min(offsetY, Math.max(0, (dh - boxHeight) / 2)))
  ctx.fillStyle = '#101214'
  ctx.fillRect(0, 0, output.width, output.height)
  ctx.drawImage(source, (boxWidth - dw) / 2 + safeOffsetX, (boxHeight - dh) / 2 + safeOffsetY, dw, dh)
  return output
}

export function downloadCanvas(canvas: HTMLCanvasElement, name: string, jpeg = true) {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, jpeg ? 'image/jpeg' : 'image/png', 0.92)
}
