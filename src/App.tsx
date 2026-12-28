import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  Aperture, ChevronDown, Download, ImagePlus, Info, Languages,
  Moon, RotateCcw, SlidersHorizontal, Sun, Undo2, Redo2,
  Upload, ZoomIn, ZoomOut, Crop, Palette, Printer, Share2, Layers3, Smartphone, X,
} from 'lucide-react'
import JSZip from 'jszip'
import {
  applyPreset, autoPrintOrientation, cropCanvas, defaultAdjustments, downloadCanvas, histogram,
  presets, processImage, printTarget, PRINT_MEDIA, type Adjustments,
} from './processing'

type QueueItem = {
  id: string
  name: string
  canvas: HTMLCanvasElement
  adjustments: Adjustments
  orientation: 'portrait' | 'landscape'
}
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const controlGroups: Array<{ title: string; controls: Array<[keyof Adjustments, string, number, number, number]> }> = [
  { title: 'Базовая коррекция', controls: [
    ['exposure', 'Экспозиция', -2, 2, 0.01], ['brightness', 'Яркость', -100, 100, 1],
    ['contrast', 'Контрастность', -50, 50, 1], ['gamma', 'Гамма', 0.2, 2.2, 0.01],
  ] },
  { title: 'Цвет', controls: [
    ['saturation', 'Насыщенность', -100, 100, 1], ['vibrance', 'Vibrance', -100, 100, 1],
    ['temperature', 'Температура', -100, 100, 1], ['tint', 'Оттенок', -100, 100, 1],
  ] },
  { title: 'Тональный диапазон', controls: [
    ['highlights', 'Света', -100, 100, 1], ['shadows', 'Тени', -100, 100, 1],
    ['whites', 'Точки белого', -100, 100, 1], ['blacks', 'Точки чёрного', -100, 100, 1],
  ] },
  { title: 'Детализация и ZINK', controls: [
    ['sharpness', 'Резкость', 0, 100, 1], ['zink', 'Интенсивность профиля', 0, 100, 1],
  ] },
]

function appIcon(name: string) {
  return name === 'zink' ? <Aperture size={17} /> : <Palette size={17} />
}

const initialAutoAdjustments = applyPreset(defaultAdjustments, presets['Auto Optimize'])

export default function App() {
  const [language, setLanguage] = useState<'ru' | 'en'>('ru')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [activeTab, setActiveTab] = useState<'edit' | 'crop' | 'calibration' | 'batch'>('edit')
  const [preset, setPreset] = useState('Auto Optimize')
  const [adjustments, setAdjustments] = useState<Adjustments>(initialAutoAdjustments)
  const [source, setSource] = useState<HTMLCanvasElement | null>(null)
  const [preview, setPreview] = useState<HTMLCanvasElement | null>(null)
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [history, setHistory] = useState<Adjustments[]>([defaultAdjustments, initialAutoAdjustments])
  const [historyIndex, setHistoryIndex] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait')
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 })
  const [compare, setCompare] = useState(50)
  const [quality, setQuality] = useState(92)
  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg')
  const [profileName, setProfileName] = useState('Xiaomi ZINK · Approximate')
  const [calibrationMode, setCalibrationMode] = useState('standard')
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [installHelpOpen, setInstallHelpOpen] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const compareDragRef = useRef<number | null>(null)
  const previewFrameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onInstallPrompt)
  }, [])

  const installApp = async () => {
    if (!installPrompt) {
      setInstallHelpOpen(true)
      return
    }
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  useEffect(() => {
    if (!source) return
    const max = window.innerWidth < 800 ? 900 : 1400
    const scale = Math.min(1, max / Math.max(source.width, source.height))
    const timeout = window.setTimeout(() => {
      setPreview(processImage(source, adjustments, Math.round(source.width * scale), Math.round(source.height * scale)))
    }, 90)
    return () => window.clearTimeout(timeout)
  }, [source, adjustments])

  const histogramData = useMemo(() => preview ? histogram(preview) : new Array(256).fill(0), [preview])
  const printPreview = useMemo(
    () => preview ? cropCanvas(preview, zoom, cropOffset.x, cropOffset.y, orientation) : null,
    [preview, zoom, cropOffset, orientation],
  )
  const originalPrintPreview = useMemo(
    () => source ? cropCanvas(source, zoom, cropOffset.x, cropOffset.y, orientation) : null,
    [source, zoom, cropOffset, orientation],
  )

  const commitAdjustments = useCallback((next: Adjustments) => {
    setAdjustments(next)
    setHistory((old) => [...old.slice(0, historyIndex + 1), next])
    setHistoryIndex((index) => index + 1)
  }, [historyIndex])

  const updateAdjustment = (key: keyof Adjustments, value: number) => {
    commitAdjustments({ ...adjustments, [key]: value })
  }

  const choosePreset = (name: string) => {
    setPreset(name)
    commitAdjustments(applyPreset(adjustments, presets[name]))
  }

  const undo = () => {
    if (historyIndex <= 0) return
    const index = historyIndex - 1
    setHistoryIndex(index)
    setAdjustments(history[index])
  }

  const redo = () => {
    if (historyIndex >= history.length - 1) return
    const index = historyIndex + 1
    setHistoryIndex(index)
    setAdjustments(history[index])
  }

  const reset = () => {
    setPreset('Custom')
    commitAdjustments(defaultAdjustments)
  }

  const resetCrop = () => {
    setZoom(1)
    setCropOffset({ x: 0, y: 0 })
  }

  const selectOrientation = (next: 'portrait' | 'landscape') => {
    setOrientation(next)
    setCropOffset({ x: 0, y: 0 })
    if (selectedId) {
      setQueue((items) => items.map((item) => item.id === selectedId ? { ...item, orientation: next } : item))
    }
  }

  const startCropDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activeTab !== 'crop') return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const moveCrop = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const target = printTarget(orientation)
    const deltaX = (event.clientX - drag.x) * target.width / bounds.width
    const deltaY = (event.clientY - drag.y) * target.height / bounds.height
    setCropOffset((offset) => ({ x: offset.x + deltaX, y: offset.y + deltaY }))
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY }
  }

  const endCropDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
  }

  const moveCompareTo = (clientX: number) => {
    const bounds = previewFrameRef.current?.getBoundingClientRect()
    if (!bounds || bounds.width <= 0) return
    const leftPercent = Math.min(100, Math.max(0, ((clientX - bounds.left) / bounds.width) * 100))
    setCompare(100 - leftPercent)
  }

  const startCompareDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    compareDragRef.current = event.pointerId
    moveCompareTo(event.clientX)
  }

  const continueCompareDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (compareDragRef.current === event.pointerId) moveCompareTo(event.clientX)
  }

  const endCompareDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (compareDragRef.current === event.pointerId) compareDragRef.current = null
  }

  const loadFiles = useCallback(async (files: FileList | File[]) => {
    const items: QueueItem[] = []
    const autoAdjustments = applyPreset(defaultAdjustments, presets['Auto Optimize'])
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue
      const url = URL.createObjectURL(file)
      const image = new Image()
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error(`Не удалось открыть ${file.name}`))
        image.src = url
      })
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(image, 0, 0)
      URL.revokeObjectURL(url)
      const item = {
        id: crypto.randomUUID(),
        name: file.name,
        canvas,
        adjustments: { ...autoAdjustments },
        orientation: autoPrintOrientation(canvas.width, canvas.height),
      }
      items.push(item)
    }
    if (!items.length) return
    setQueue((old) => [...old, ...items])
    setSelectedId(items[0].id)
    setSource(items[0].canvas)
    setPreset('Auto Optimize')
    setAdjustments(autoAdjustments)
    setHistory([defaultAdjustments, autoAdjustments])
    setHistoryIndex(1)
    setOrientation(items[0].orientation)
    resetCrop()
  }, [])

  const exportOne = () => {
    if (!preview) return
    const output = cropCanvas(preview, zoom, cropOffset.x, cropOffset.y, orientation)
    downloadCanvas(output, `zink-studio-${Date.now()}.${format === 'jpeg' ? 'jpg' : 'png'}`, format === 'jpeg')
  }

  const exportFullResolution = () => {
    if (!source) return
    const processed = processImage(source, adjustments)
    const output = cropCanvas(processed, zoom, cropOffset.x, cropOffset.y, orientation)
    downloadCanvas(output, `zink-studio-print-${Date.now()}.${format === 'jpeg' ? 'jpg' : 'png'}`, format === 'jpeg')
  }

  const exportZip = async () => {
    if (!queue.length) return
    const zip = new JSZip()
    for (const item of queue) {
      const processed = processImage(item.canvas, item.adjustments)
      const output = cropCanvas(processed, 1, 0, 0, item.orientation)
      const blob = await new Promise<Blob>((resolve) => output.toBlob((b) => resolve(b ?? new Blob()), 'image/jpeg', quality / 100))
      zip.file(`${item.name.replace(/\.[^.]+$/, '')}-zink.jpg`, blob)
    }
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'zink-studio-batch.zip'
    a.click()
    URL.revokeObjectURL(url)
  }

  const share = async () => {
    if (!preview) return
    const output = cropCanvas(preview, zoom, cropOffset.x, cropOffset.y, orientation)
    const blob = await new Promise<Blob>((resolve) => output.toBlob((b) => resolve(b ?? new Blob()), 'image/jpeg', quality / 100))
    const file = new File([blob], 'zink-studio.jpg', { type: 'image/jpeg' })
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'ZINK Studio' })
    } else {
      downloadCanvas(output, 'zink-studio.jpg', true)
    }
  }

  const histogramBars = useMemo(() => {
    const max = Math.max(...histogramData, 1)
    return histogramData.map((value, i) => ({
      i,
      h: Math.max(1, (value / max) * 70),
    }))
  }, [histogramData])

  const effectivePpi = source
    ? Math.round(Math.min(
      source.width / (orientation === 'portrait' ? PRINT_MEDIA.widthInches : PRINT_MEDIA.heightInches),
      source.height / (orientation === 'portrait' ? PRINT_MEDIA.heightInches : PRINT_MEDIA.widthInches),
    ))
    : 0
  const targetPixels = printTarget(orientation)

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark"><Aperture size={19} /></span><span>ZINK Studio</span></div>
        <div className="top-actions">
          <button className="icon-button" onClick={undo} title="Undo"><Undo2 size={17} /></button>
          <button className="icon-button" onClick={redo} title="Redo"><Redo2 size={17} /></button>
          <div className="divider" />
          <button className="icon-button install-button" onClick={installApp} title="Установить приложение" aria-label="Установить приложение"><Smartphone size={17} /></button>
          <button className="icon-button mobile-adjust-button" onClick={() => setMobilePanelOpen((open) => !open)} title="Коррекция: экспозиция, цвет и детализация" aria-label="Настройки коррекции"><SlidersHorizontal size={17} /></button>
          <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Theme">
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="icon-button" onClick={() => setLanguage(language === 'ru' ? 'en' : 'ru')} title="Language"><Languages size={17} /></button>
          <button className="primary-button" onClick={exportFullResolution}><Download size={16} /> Экспорт</button>
        </div>
      </header>

      <aside className="left-panel">
        <button className="import-button" onClick={() => fileRef.current?.click()}><Upload size={16} /> Импортировать</button>
        <input ref={fileRef} className="hidden" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/tiff" multiple onChange={(e) => e.target.files && loadFiles(e.target.files)} />

        <div className="panel-section">
          <p className="section-label">Пресет</p>
          <div className="preset-list">
            {Object.keys(presets).map((name) => (
              <button key={name} className={preset === name ? 'preset active' : 'preset'} onClick={() => choosePreset(name)}>
                {appIcon(name === 'High Detail' || name === 'Landscape' ? 'zink' : 'preset')}<span>{name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="panel-section profile-block">
          <p className="section-label">Профиль принтера</p>
          <button className="select-row"><Printer size={16} /><span><b>Xiaomi ZINK</b><small>{profileName}</small></span><ChevronDown size={15} /></button>
        </div>

        {queue.length > 0 && (
          <div className="panel-section queue">
            <p className="section-label">Очередь · {queue.length}</p>
            {queue.map((item) => (
              <button key={item.id} className={selectedId === item.id ? 'queue-item active' : 'queue-item'} onClick={() => {
                setSelectedId(item.id)
                setSource(item.canvas)
                setAdjustments(item.adjustments)
                setOrientation(item.orientation)
                resetCrop()
              }}>
                <span className="queue-thumb" /> <span>{item.name}</span>
              </button>
            ))}
          </div>
        )}
      </aside>

      <main className="workspace">
        <nav className="workspace-tabs">
          {([
            ['edit', 'Редактирование', SlidersHorizontal],
            ['crop', 'Кадрирование', Crop],
            ['calibration', 'Калибровка', Palette],
            ['batch', 'Пакет', Layers3],
          ] as const).map(([tab, label, Icon]) => (
            <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => {
              setActiveTab(tab)
              setMobilePanelOpen(tab === 'edit' && window.matchMedia('(max-width: 900px)').matches)
            }}><Icon size={15} />{label}</button>
          ))}
        </nav>

        {activeTab === 'batch' ? (
          <section className="batch-view">
            <div className="batch-head"><h2>Пакетная обработка</h2><button className="primary-button" onClick={exportZip}>Экспорт ZIP</button></div>
            {queue.length === 0 ? <div className="empty-state"><Layers3 /><p>Загрузите несколько фотографий для пакетной обработки</p><button className="import-button" onClick={() => fileRef.current?.click()}>Добавить файлы</button></div> :
              <div className="batch-grid">{queue.map((item) => <div className="batch-card" key={item.id}><div className="batch-thumb" /><b>{item.name}</b><span>{item.canvas.width} × {item.canvas.height}</span></div>)}</div>}
          </section>
        ) : activeTab === 'calibration' ? (
          <section className="calibration-view">
            <div className="calibration-head"><span className="step-number">1</span><div><h2>Мастер калибровки</h2><p>Создайте и распечатайте таблицу образцов через Xiaomi Home</p></div></div>
            <div className="calibration-card">
              <label>Режим</label>
              <div className="segmented">
                {[
                  ['quick', 'Быстрый · 24'],
                  ['standard', 'Стандартный · 64'],
                  ['extended', 'Расширенный · 192'],
                ].map(([value, label]) => <button key={value} className={calibrationMode === value ? 'active' : ''} onClick={() => setCalibrationMode(value)}>{label}</button>)}
              </div>
              <button className="primary-button" onClick={() => window.print()}>Скачать тестовую таблицу</button>
            </div>
            <div className="calibration-note"><Info size={16} /><span>Профиль является приблизительным до реальных измерений. Камера телефона без калибровки не заменяет сканер или колориметр.</span></div>
          </section>
        ) : (
          <section className={source ? 'preview-stage print-ready' : 'preview-stage'}>
            {source && (
              <div className="print-ready-badge">
                <b>Автоподготовка · {orientation === 'portrait' ? '2 × 3″' : '3 × 2″'}</b>
                <span>{targetPixels.width} × {targetPixels.height} px · {effectivePpi || PRINT_MEDIA.targetPpi} PPI</span>
                <small>Номинально {PRINT_MEDIA.hardwareDpi} DPI; Xiaomi Home может изменить размер</small>
              </div>
            )}
            {printPreview ? (
              <div
                ref={previewFrameRef}
                className={activeTab === 'crop' ? 'preview-frame crop-active' : 'preview-frame'}
                style={{ aspectRatio: orientation === 'portrait' ? '2 / 3' : '3 / 2' }}
                title={activeTab === 'crop' ? 'Перетащите фото, чтобы изменить кадр' : undefined}
                onPointerDown={startCropDrag}
                onPointerMove={moveCrop}
                onPointerUp={endCropDrag}
                onPointerCancel={endCropDrag}
              >
                <canvas
                  ref={(node) => {
                    if (node) {
                      const ctx = node.getContext('2d')
                      node.width = printPreview.width
                      node.height = printPreview.height
                      ctx?.drawImage(printPreview, 0, 0)
                    }
                  }}
                  className="preview-canvas"
                />
                {originalPrintPreview && (
                  <canvas
                    ref={(node) => {
                      if (node) {
                        const ctx = node.getContext('2d')
                        node.width = originalPrintPreview.width
                        node.height = originalPrintPreview.height
                        ctx?.drawImage(originalPrintPreview, 0, 0)
                      }
                    }}
                    className="preview-canvas original-layer"
                    style={{ clipPath: `inset(0 ${compare}% 0 0)` }}
                  />
                )}
                {originalPrintPreview && (
                  <button
                    type="button"
                    className="compare-divider"
                    role="slider"
                    aria-label="Разделитель сравнения До и После"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(100 - compare)}
                    aria-orientation="horizontal"
                    style={{ left: `${100 - compare}%` }}
                    onPointerDown={startCompareDrag}
                    onPointerMove={continueCompareDrag}
                    onPointerUp={endCompareDrag}
                    onPointerCancel={endCompareDrag}
                    onDoubleClick={() => setCompare(50)}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowLeft') setCompare((value) => Math.min(100, value + 2))
                      if (event.key === 'ArrowRight') setCompare((value) => Math.max(0, value - 2))
                    }}
                  />
                )}
                {activeTab === 'crop' && <div className="crop-grid"><i /><i /><i /><i /></div>}
                <div className="before-label">ПОСЛЕ</div>
                {originalPrintPreview && <div className="after-label">ДО</div>}
              </div>
            ) : (
              <div className="empty-preview">
                <div className="empty-icon"><ImagePlus size={32} /></div>
                <h2>Добавьте фотографию</h2>
                <p>JPEG, PNG, WebP, HEIC, AVIF, TIFF</p>
                <button className="primary-button" onClick={() => fileRef.current?.click()}><Upload size={16} /> Выбрать фото</button>
              </div>
            )}
            {preview && activeTab === 'edit' && (
              <div className="compare">
                <span>До</span><input aria-label="Сравнение" type="range" min="0" max="100" value={compare} onChange={(e) => setCompare(Number(e.target.value))} /><span>После</span>
              </div>
            )}
            {source && activeTab === 'crop' && <span className="crop-instruction">Перетащите фото · ползунок — масштаб</span>}
            {preview && activeTab === 'crop' && (
              <div className="crop-controls">
                <button className={orientation === 'portrait' ? 'active' : ''} onClick={() => selectOrientation('portrait')}>2 × 3</button>
                <button className={orientation === 'landscape' ? 'active' : ''} onClick={() => selectOrientation('landscape')}>3 × 2</button>
                <button onClick={() => setZoom(Math.max(1, zoom - 0.1))}><ZoomOut size={16} /></button>
                <input aria-label="Масштаб кадрирования" type="range" min="1" max="2.5" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
                <button onClick={() => setZoom(Math.min(2.5, zoom + 0.1))}><ZoomIn size={16} /></button>
                <button onClick={resetCrop} aria-label="Сбросить кадр" title="Вернуть исходное кадрирование"><RotateCcw size={16} /></button>
              </div>
            )}
          </section>
        )}
      </main>

      {mobilePanelOpen && <button className="panel-backdrop" aria-label="Закрыть настройки" onClick={() => setMobilePanelOpen(false)} />}
      <aside className={mobilePanelOpen ? 'right-panel mobile-open' : 'right-panel'}>
        {activeTab === 'calibration' ? (
          <div className="right-scroll">
            <div className="mobile-panel-heading"><b>Профиль принтера</b><button className="icon-button" onClick={() => setMobilePanelOpen(false)} aria-label="Закрыть"><X size={18} /></button></div>
            <div className="panel-section"><p className="section-label">Состояние профиля</p><div className="metric-card"><b>Некалиброванный</b><span>Приблизительная эвристика ZINK</span></div></div>
          </div>
        ) : (
          <div className="right-scroll">
            <div className="mobile-panel-heading"><b>Настройки</b><button className="icon-button" onClick={() => setMobilePanelOpen(false)} aria-label="Закрыть"><X size={18} /></button></div>
            <label className="mobile-preset">Пресет<select value={preset} onChange={(e) => choosePreset(e.target.value)}>{Object.keys(presets).map((name) => <option key={name}>{name}</option>)}</select></label>
            <div className="histogram-section">
              <div className="histogram-head"><p className="section-label">Гистограмма RGB</p><span>{source ? `${source.width} × ${source.height}` : '—'}</span></div>
              <div className="histogram">{histogramBars.filter((_, i) => i % 2 === 0).map(({ i, h }) => <i key={i} style={{ height: `${h}%` }} />)}</div>
            </div>
            {controlGroups.map((group) => (
              <div className="control-group" key={group.title}>
                <div className="control-head"><p className="section-label">{group.title}</p><button onClick={() => reset()} title="Сбросить группу"><RotateCcw size={13} /></button></div>
                {group.controls.map(([key, label, min, max, step]) => (
                  <div className="control" key={key}>
                    <div className="control-label"><span>{label}</span><input type="number" min={min} max={max} step={step} value={Number(adjustments[key].toFixed(2))} onChange={(e) => updateAdjustment(key, Number(e.target.value))} /></div>
                    <input type="range" min={min} max={max} step={step} value={adjustments[key]} onChange={(e) => updateAdjustment(key, Number(e.target.value))} />
                  </div>
                ))}
              </div>
            ))}
            <div className="control-group export-group">
              <p className="section-label">Экспорт</p>
              <div className="export-options">
                <label>Формат<select value={format} onChange={(e) => setFormat(e.target.value as 'jpeg' | 'png')}><option value="jpeg">JPEG</option><option value="png">PNG</option></select></label>
                <label>Качество<input type="number" min="50" max="100" value={quality} onChange={(e) => setQuality(Number(e.target.value))} /></label>
              </div>
              <button className="primary-button full" onClick={exportOne}><Download size={15} /> Экспортировать</button>
              <button className="secondary-button full" onClick={share}><Share2 size={15} /> Поделиться</button>
            </div>
          </div>
        )}
      </aside>

      <footer className="statusbar">
        <span><b>{source ? `${source.width} × ${source.height}` : 'Нет изображения'}</b></span>
        <span>{orientation === 'portrait'
          ? `${PRINT_MEDIA.widthMm} × ${PRINT_MEDIA.heightMm} мм`
          : `${PRINT_MEDIA.heightMm} × ${PRINT_MEDIA.widthMm} мм`}</span>
        <span>{effectivePpi ? `${effectivePpi} эффективный PPI` : '— PPI'}</span>
        <span className="status-profile"><i />{profileName}</span>
        <span className="memory-status"><b>Local only</b></span>
      </footer>

      {installHelpOpen && (
        <div className="install-overlay" role="presentation" onClick={() => setInstallHelpOpen(false)}>
          <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={(event) => event.stopPropagation()}>
            <div className="install-dialog-head"><div className="brand-mark"><Aperture size={19} /></div><button className="icon-button" onClick={() => setInstallHelpOpen(false)} aria-label="Закрыть"><X size={18} /></button></div>
            <h2 id="install-title">ZINK Studio на вашем устройстве</h2>
            <p>Добавьте приложение на экран «Домой», чтобы открывать его отдельным окном.</p>
            <ol>
              <li>В Chrome на iPhone откройте меню <b>⋯</b> и выберите <b>«Добавить на главный экран»</b>. Если пункта нет, откройте эту страницу в Safari и нажмите <b>Поделиться → На экран «Домой»</b>.</li>
              <li>Сначала откройте приложение с интернетом — после загрузки интерфейс и обработчик сохранятся для работы офлайн.</li>
            </ol>
            <p className="install-note">Фотографии обрабатываются на устройстве и не сохраняются после закрытия страницы.</p>
            <button className="primary-button full" onClick={() => setInstallHelpOpen(false)}>Понятно</button>
          </section>
        </div>
      )}
    </div>
  )
}
