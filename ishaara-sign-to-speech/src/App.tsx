import { useEffect, useRef, useState } from 'react'
import {
  DrawingUtils,
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision'
import * as tf from '@tensorflow/tfjs'

type StatusTone = 'info' | 'ok' | 'error'
type AppMode = 'translate' | 'studio'

type Landmark = { x: number; y: number; z: number }
type Sample = { label: string; features: number[]; createdAt: string }
type Dataset = Record<string, Sample[]>

type TrainingStatus = {
  tone: StatusTone
  message: string
  epoch: number
  totalEpochs: number
  loss: number | null
  accuracy: number | null
}

type PredictionState = {
  label: string
  confidence: number
  status: string
  tone: StatusTone
}

type HistoryEntry = {
  id: string
  label: string
  confidence: number
  at: string
}

type StoredPayload = {
  labels: string[]
  dataset: Dataset
}

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm'

const DEFAULT_LABELS = ['Hello', 'Thanks', 'Yes', 'No', 'Help', 'Please']
const HAND_SIZE = 21 * 3
const FEATURE_SIZE = HAND_SIZE * 2
const CONFIDENCE_THRESHOLD = 0.7
const SMOOTHING_WINDOW = 3
const MIN_SMOOTHING_VOTES = 3
const SAME_SIGN_COOLDOWN_MS = 2000
const PREDICTION_INTERVAL_MS = 60
const NEUTRAL_RESET_CHECKS = 4
const STORAGE_KEY = 'ishaara:dataset:v1'
const MODEL_STORAGE_KEY = 'localstorage://ishaara-sign-model'
const LOW_SAMPLE_THRESHOLD = 30

function clampLabel(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, 32)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function normalizeHand(landmarks: Landmark[]): number[] {
  if (landmarks.length !== 21) {
    return Array<number>(HAND_SIZE).fill(0)
  }

  const wrist = landmarks[0]
  const middleMcp = landmarks[9]
  const dx = middleMcp.x - wrist.x
  const dy = middleMcp.y - wrist.y
  const dz = middleMcp.z - wrist.z
  const scale = Math.hypot(dx, dy, dz) || 1

  const out: number[] = []
  for (const point of landmarks) {
    out.push((point.x - wrist.x) / scale)
    out.push((point.y - wrist.y) / scale)
    out.push((point.z - wrist.z) / scale)
  }
  return out
}

function landmarksToFeatureVector(result: HandLandmarkerResult): number[] {
  const hands: Array<{ label: string; score: number; landmarks: Landmark[] }> = []

  for (let i = 0; i < result.landmarks.length; i += 1) {
    const raw = result.landmarks[i] as Landmark[] | undefined
    if (!raw || raw.length !== 21) continue
    const handedness = result.handednesses?.[i]?.[0]
    hands.push({
      label: handedness?.categoryName ?? 'Unknown',
      score: handedness?.score ?? 0,
      landmarks: raw,
    })
  }

  if (hands.length === 0) {
    return Array<number>(FEATURE_SIZE).fill(0)
  }

  const slots: Array<number[] | null> = [null, null]
  const used = new Set<number>()

  const assignByLabel = (label: string, slot: number) => {
    let bestIndex = -1
    let bestScore = -1
    for (let i = 0; i < hands.length; i += 1) {
      if (used.has(i)) continue
      if (hands[i].label.toLowerCase() !== label) continue
      if (hands[i].score > bestScore) {
        bestScore = hands[i].score
        bestIndex = i
      }
    }
    if (bestIndex >= 0) {
      slots[slot] = normalizeHand(hands[bestIndex].landmarks)
      used.add(bestIndex)
    }
  }

  assignByLabel('right', 0)
  assignByLabel('left', 1)

  const remaining = hands
    .map((hand, index) => ({ hand, index }))
    .filter((entry) => !used.has(entry.index))
    .sort((a, b) => a.hand.landmarks[0].x - b.hand.landmarks[0].x)

  for (const entry of remaining) {
    const emptySlot = slots.findIndex((slot) => slot === null)
    if (emptySlot === -1) break
    slots[emptySlot] = normalizeHand(entry.hand.landmarks)
  }

  return [...(slots[0] ?? Array<number>(HAND_SIZE).fill(0)), ...(slots[1] ?? Array<number>(HAND_SIZE).fill(0))]
}

function hasHandData(features: number[]): boolean {
  return features.some((value) => value !== 0)
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function parseImportedDataset(value: unknown): Dataset {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Dataset JSON must be an object mapping labels to samples.')
  }

  const raw = value as Record<string, unknown>
  const next: Dataset = {}

  for (const [rawLabel, rawSamples] of Object.entries(raw)) {
    const label = clampLabel(rawLabel)
    if (!label || !Array.isArray(rawSamples)) continue

    const samples: Sample[] = []
    for (const item of rawSamples) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const record = item as Record<string, unknown>
      const featuresRaw = record.features
      const labelRaw = typeof record.label === 'string' ? clampLabel(record.label) : label
      if (!Array.isArray(featuresRaw) || featuresRaw.length !== FEATURE_SIZE) continue
      if (!featuresRaw.every(isFiniteNumber)) continue
      const createdAt = typeof record.createdAt === 'string' ? record.createdAt : new Date().toISOString()
      samples.push({ label: labelRaw || label, features: featuresRaw, createdAt })
    }

    if (samples.length > 0) {
      next[label] = samples
    }
  }

  return next
}

function parseStoredPayload(value: unknown): StoredPayload | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const rawLabels = Array.isArray(record.labels) ? record.labels : []
  const labels = rawLabels
    .filter((item): item is string => typeof item === 'string')
    .map(clampLabel)
    .filter((label) => label.length > 0)

  let dataset: Dataset = {}
  try {
    dataset = parseImportedDataset(record.dataset ?? {})
  } catch {
    dataset = {}
  }
  const mergedLabels = [...labels]
  for (const label of Object.keys(dataset)) {
    if (!mergedLabels.includes(label)) mergedLabels.push(label)
  }

  if (mergedLabels.length === 0 && Object.keys(dataset).length === 0) return null
  return { labels: mergedLabels.length > 0 ? mergedLabels : DEFAULT_LABELS, dataset }
}

function countDatasetSamples(dataset: Dataset): number {
  return Object.values(dataset).reduce((sum, samples) => sum + samples.length, 0)
}

function looksLikeSampleArray(value: unknown): value is Array<Record<string, unknown>> {
  if (!Array.isArray(value) || value.length === 0) return false
  return value.some((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false
    const record = item as Record<string, unknown>
    const features = record.features
    return Array.isArray(features) && (features.length === FEATURE_SIZE || features.length === HAND_SIZE) && features.some(isFiniteNumber)
  })
}

function extractDatasetPayload(value: unknown): StoredPayload | null {
  const stored = parseStoredPayload(value)
  if (stored && countDatasetSamples(stored.dataset) > 0) return stored

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    // Common wrapper shapes: { dataset: {...} } or { samples: {...} } or direct label map
    const candidates: unknown[] = [record.dataset, record.samples, record.data, value]
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue
      const obj = candidate as Record<string, unknown>
      const hasSampleArrays = Object.values(obj).some(looksLikeSampleArray)
      if (!hasSampleArrays) continue
      try {
        const dataset = parseImportedDataset(candidate)
        if (countDatasetSamples(dataset) > 0) {
          const labels = Object.keys(dataset)
          return { labels: labels.length > 0 ? labels : DEFAULT_LABELS, dataset }
        }
      } catch {
        // keep scanning
      }
    }
  }

  return null
}

function recoverDatasetFromLocalStorage(): { payload: StoredPayload; sourceKey: string } | null {
  if (typeof window === 'undefined') return null

  const canonicalRaw = window.localStorage.getItem(STORAGE_KEY)
  if (canonicalRaw) {
    try {
      const canonical = extractDatasetPayload(JSON.parse(canonicalRaw) as unknown)
      if (canonical && countDatasetSamples(canonical.dataset) > 0) {
        return { payload: canonical, sourceKey: STORAGE_KEY }
      }
    } catch {
      // fall through to recovery scan
    }
  }

  let best: { payload: StoredPayload; sourceKey: string; count: number } | null = null
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i)
    if (!key || key === STORAGE_KEY) continue
    const raw = window.localStorage.getItem(key)
    if (!raw) continue
    try {
      const parsed = JSON.parse(raw) as unknown
      const payload = extractDatasetPayload(parsed)
      if (!payload) continue
      const count = countDatasetSamples(payload.dataset)
      if (count <= 0) continue
      if (!best || count > best.count) {
        best = { payload, sourceKey: key, count }
      }
    } catch {
      // ignore non-JSON keys
    }
  }

  if (best) {
    console.info(`[ISHAARA] Recovered ${best.count} dataset sample(s) from localStorage key "${best.sourceKey}".`)
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ labels: best.payload.labels, dataset: best.payload.dataset } satisfies StoredPayload),
      )
    } catch {
      // ignore persistence errors
    }
    return { payload: best.payload, sourceKey: best.sourceKey }
  }

  return null
}

function shuffleInPlace<T>(items: T[]): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = items[i]
    items[i] = items[j]
    items[j] = temp
  }
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function loadStoredPayload(): { payload: StoredPayload | null; restoredFrom: string | null } {
  if (typeof window === 'undefined') return { payload: null, restoredFrom: null }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      const payload = parseStoredPayload(parsed)
      const count = payload ? countDatasetSamples(payload.dataset) : 0
      if (payload && count > 0) {
        return { payload, restoredFrom: STORAGE_KEY }
      }

      // Canonical key exists but has no samples (or was unreadable as samples).
      // Scan other keys for recoverable datasets before falling back to empty defaults.
      const recovered = recoverDatasetFromLocalStorage()
      if (recovered) {
        return { payload: recovered.payload, restoredFrom: recovered.sourceKey }
      }
      if (payload) {
        return { payload, restoredFrom: STORAGE_KEY }
      }
    } else {
      const recovered = recoverDatasetFromLocalStorage()
      if (recovered) {
        return { payload: recovered.payload, restoredFrom: recovered.sourceKey }
      }
    }
  } catch {
    const recovered = recoverDatasetFromLocalStorage()
    if (recovered) {
      return { payload: recovered.payload, restoredFrom: recovered.sourceKey }
    }
  }
  return { payload: null, restoredFrom: null }
}

function App() {
  const [initialStorage] = useState(() => loadStoredPayload())
  const initialPayload = initialStorage.payload
  const hasMountedRef = useRef(false)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const rafRef = useRef<number | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const latestFeaturesRef = useRef<number[]>(Array<number>(FEATURE_SIZE).fill(0))
  const latestHandsRef = useRef(0)
  const holdIntervalRef = useRef<number | null>(null)
  const selectedLabelRef = useRef<string>(initialPayload?.labels[0] ?? DEFAULT_LABELS[0])

  const modelRef = useRef<tf.LayersModel | null>(null)
  const modelLabelsRef = useRef<string[]>([])
  const predictionEnabledRef = useRef(false)
  const predictionBufferRef = useRef<string[]>([])
  const isPredictingRef = useRef(false)
  const lastPredictionAtRef = useRef(0)
  const neutralChecksRef = useRef(0)
  const lastPredictionUiRef = useRef<{ label: string; confidenceBucket: number; status: string; tone: StatusTone; handsCount: number } | null>(null)

  const autoSpeakRef = useRef(true)
  const lastSpokenLabelRef = useRef<string | null>(null)
  const lastSpokenAtRef = useRef(0)
  const lastStableLabelRef = useRef<string | null>(null)
  const lastStableAtRef = useRef(0)

  const [mode, setMode] = useState<AppMode>('studio')
  const [modelStatus, setModelStatus] = useState('Loading hand model...')
  const [cameraStatus, setCameraStatus] = useState('Requesting camera access...')
  const [cameraTone, setCameraTone] = useState<StatusTone>('info')
  const [handsDetected, setHandsDetected] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const [labels, setLabels] = useState<string[]>(initialPayload?.labels ?? DEFAULT_LABELS)
  const [selectedLabel, setSelectedLabel] = useState<string>(initialPayload?.labels[0] ?? DEFAULT_LABELS[0])
  const [customLabel, setCustomLabel] = useState('')
  const [dataset, setDataset] = useState<Dataset>(initialPayload?.dataset ?? {})
  const [captureMessage, setCaptureMessage] = useState(
    initialPayload
      ? initialStorage.restoredFrom && initialStorage.restoredFrom !== STORAGE_KEY
        ? `Recovered dataset from localStorage key "${initialStorage.restoredFrom}".`
        : 'Restored dataset from local storage.'
      : 'Ready to record samples.',
  )
  const [captureTone, setCaptureTone] = useState<StatusTone>(initialPayload ? 'ok' : 'info')
  const [isHolding, setIsHolding] = useState(false)

  const [isTraining, setIsTraining] = useState(false)
  const [training, setTraining] = useState<TrainingStatus>({
    tone: 'info',
    message: 'No model trained yet.',
    epoch: 0,
    totalEpochs: 0,
    loss: null,
    accuracy: null,
  })
  const [modelReady, setModelReady] = useState(false)
  const [trainedLabelCount, setTrainedLabelCount] = useState(0)

  const [predictionEnabled, setPredictionEnabled] = useState(false)
  const [prediction, setPrediction] = useState<PredictionState>({
    label: '—',
    confidence: 0,
    status: 'Train a model and start live prediction.',
    tone: 'info',
  })

  const [autoSpeak, setAutoSpeak] = useState(true)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [speechNotice, setSpeechNotice] = useState('Speech ready.')
  const [copyNotice, setCopyNotice] = useState('')
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    selectedLabelRef.current = selectedLabel
  }, [selectedLabel])

  useEffect(() => {
    autoSpeakRef.current = autoSpeak
  }, [autoSpeak])



  useEffect(() => {
    predictionEnabledRef.current = predictionEnabled
    if (!predictionEnabled) {
      predictionBufferRef.current = []
      isPredictingRef.current = false
      lastStableLabelRef.current = null
      lastStableAtRef.current = 0
      neutralChecksRef.current = 0
      lastPredictionUiRef.current = null
    }
  }, [predictionEnabled])

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      // Skip the initial mount write to avoid overwriting existing storage with defaults.
      // Recovery (if any) is persisted during loadStoredPayload().
      return
    }
    const payload: StoredPayload = { labels, dataset }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota / availability errors.
    }
  }, [labels, dataset])

  const speakLabel = (text: string, manual = false): boolean => {
    if (!speechSupported || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (manual) setSpeechNotice('Speech synthesis is not supported in this browser.')
      return false
    }
    const trimmed = text.trim()
    if (!trimmed) return false

    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(trimmed)
      utterance.rate = 1
      utterance.pitch = 1
      utterance.onend = () => setSpeechNotice(`Spoke "${trimmed}".`)
      utterance.onerror = () => setSpeechNotice('Speech synthesis could not play this utterance.')
      window.speechSynthesis.speak(utterance)
      if (manual) setSpeechNotice(`Speaking "${trimmed}"...`)
      return true
    } catch {
      if (manual) setSpeechNotice('Speech synthesis failed to start.')
      return false
    }
  }

  const commitStablePredictionRef = useRef<(label: string, confidence: number, force?: boolean) => void>(() => {})

  useEffect(() => {
    commitStablePredictionRef.current = (label: string, confidence: number, force = false) => {
      const now = Date.now()
      const sameAsLastStable = lastStableLabelRef.current === label
      const withinCooldown = now - lastStableAtRef.current < SAME_SIGN_COOLDOWN_MS
      if (sameAsLastStable && !force && withinCooldown) return

      lastStableLabelRef.current = label
      lastStableAtRef.current = now
      setHistory((prev) => [...prev, { id: makeId(), label, confidence, at: new Date().toISOString() }].slice(-24))

      if (autoSpeakRef.current && predictionEnabledRef.current) {
        const sameAsLastSpoken = lastSpokenLabelRef.current === label
        if (!sameAsLastSpoken || now - lastSpokenAtRef.current >= SAME_SIGN_COOLDOWN_MS || force) {
          const spoke = speakLabel(label)
          if (spoke) {
            lastSpokenLabelRef.current = label
            lastSpokenAtRef.current = now
          }
        }
      }
    }
  })

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const syncCanvasSize = () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return
      const width = video.videoWidth
      const height = video.videoHeight
      if (width > 0 && height > 0 && (canvas.width !== width || canvas.height !== height)) {
        canvas.width = width
        canvas.height = height
      }
    }

    const stop = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop()
        streamRef.current = null
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
      landmarkerRef.current?.close()
      landmarkerRef.current = null
    }

    const drawResults = (result: HandLandmarkerResult) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.save()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const drawing = new DrawingUtils(ctx)
      for (const landmarks of result.landmarks) {
        drawing.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
          color: '#22d3ee',
          lineWidth: 3,
        })
        drawing.drawLandmarks(landmarks, {
          color: '#f97316',
          fillColor: '#fb923c',
          lineWidth: 1,
          radius: 3,
        })
      }
      ctx.restore()
    }

    const pushPredictionState = (next: PredictionState, handsCount: number) => {
      const confidenceBucket = Math.round(next.confidence * 20) // 5% buckets to avoid noisy re-renders
      const prev = lastPredictionUiRef.current
      if (
        prev &&
        prev.label === next.label &&
        prev.confidenceBucket === confidenceBucket &&
        prev.status === next.status &&
        prev.tone === next.tone &&
        prev.handsCount === handsCount
      ) {
        return
      }
      lastPredictionUiRef.current = { label: next.label, confidenceBucket, status: next.status, tone: next.tone, handsCount }
      setPrediction(next)
    }

    const predictFromFeatures = async (features: number[], handsCount: number) => {
      if (!predictionEnabledRef.current) return
      if (isPredictingRef.current) return

      const now = performance.now()
      if (now - lastPredictionAtRef.current < PREDICTION_INTERVAL_MS) return
      lastPredictionAtRef.current = now

      const model = modelRef.current
      const labelMap = modelLabelsRef.current
      if (!model || labelMap.length < 2) return

      if (handsCount < 1 || !hasHandData(features)) {
        predictionBufferRef.current = []
        neutralChecksRef.current += 1
        if (neutralChecksRef.current >= NEUTRAL_RESET_CHECKS) {
          lastStableLabelRef.current = null
          lastStableAtRef.current = 0
        }
        pushPredictionState(
          {
            label: '—',
            confidence: 0,
            status: 'No hand detected. Pause to reset for the next sign.',
            tone: 'info',
          },
          handsCount,
        )
        return
      }

      isPredictingRef.current = true
      try {
        const probabilities = tf.tidy(() => {
          const input = tf.tensor2d([features], [1, FEATURE_SIZE])
          const output = model.predict(input) as tf.Tensor
          return Array.from(output.dataSync())
        })

        let bestIndex = 0
        let bestScore = 0
        for (let i = 0; i < probabilities.length; i += 1) {
          const score = probabilities[i] ?? 0
          if (score > bestScore) {
            bestScore = score
            bestIndex = i
          }
        }

        const bestLabel = labelMap[bestIndex] ?? 'Unknown'
        const confidentLabel = bestScore >= CONFIDENCE_THRESHOLD ? bestLabel : '__low__'
        const buffer = [...predictionBufferRef.current, confidentLabel].slice(-SMOOTHING_WINDOW)
        predictionBufferRef.current = buffer

        const counts = new Map<string, number>()
        for (const item of buffer) {
          counts.set(item, (counts.get(item) ?? 0) + 1)
        }
        let smoothedLabel = '__low__'
        let smoothedCount = 0
        for (const [label, count] of counts.entries()) {
          if (count > smoothedCount) {
            smoothedLabel = label
            smoothedCount = count
          }
        }

        if (smoothedLabel !== '__low__' && smoothedCount >= MIN_SMOOTHING_VOTES) {
          neutralChecksRef.current = 0
          pushPredictionState(
            {
              label: smoothedLabel,
              confidence: bestScore,
              status: 'Live prediction active.',
              tone: 'ok',
            },
            handsCount,
          )
          commitStablePredictionRef.current(smoothedLabel, bestScore)
        } else {
          neutralChecksRef.current += 1
          if (neutralChecksRef.current >= NEUTRAL_RESET_CHECKS) {
            lastStableLabelRef.current = null
            lastStableAtRef.current = 0
          }
          pushPredictionState(
            {
              label: 'Low confidence',
              confidence: bestScore,
              status: `Low confidence / unstable (threshold ${Math.round(CONFIDENCE_THRESHOLD * 100)}%).`,
              tone: 'info',
            },
            handsCount,
          )
        }
      } catch {
        neutralChecksRef.current = NEUTRAL_RESET_CHECKS
        lastStableLabelRef.current = null
        lastStableAtRef.current = 0
        pushPredictionState(
          {
            label: '—',
            confidence: 0,
            status: 'Prediction error. Try retraining the model.',
            tone: 'error',
          },
          handsCount,
        )
      } finally {
        isPredictingRef.current = false
      }
    }

    const start = async () => {
      try {
        setModelStatus('Loading hand model...')
        const vision = await FilesetResolver.forVisionTasks(WASM_URL)
        if (cancelled) return

        let landmarker: HandLandmarker
        try {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
          })
        } catch {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
            },
            runningMode: 'VIDEO',
            numHands: 2,
          })
        }
        if (cancelled) {
          landmarker.close()
          return
        }
        landmarkerRef.current = landmarker
        setModelStatus('Model ready')

        setCameraStatus('Requesting camera access...')
        setCameraTone('info')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        streamRef.current = stream

        const video = videoRef.current
        if (!video) throw new Error('Video element not available')
        video.srcObject = stream
        await video.play()
        syncCanvasSize()
        setCameraStatus('Camera active')
        setCameraTone('ok')

        let lastVideoTime = -1
        const renderLoop = () => {
          if (cancelled) return
          const v = videoRef.current
          const lm = landmarkerRef.current
          if (v && lm && v.readyState >= 2) {
            syncCanvasSize()
            if (v.currentTime !== lastVideoTime) {
              lastVideoTime = v.currentTime
              const result = lm.detectForVideo(v, performance.now())
              drawResults(result)
              const features = landmarksToFeatureVector(result)
              latestFeaturesRef.current = features
              latestHandsRef.current = result.landmarks.length
              setHandsDetected(result.landmarks.length)
              void predictFromFeatures(features, result.landmarks.length)
            }
          }
          rafRef.current = requestAnimationFrame(renderLoop)
        }
        rafRef.current = requestAnimationFrame(renderLoop)
      } catch (err) {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Unknown error'
        setError(message)
        setCameraStatus('Camera/model error')
        setCameraTone('error')
        setModelStatus((prev) => (prev === 'Model ready' ? prev : 'Model failed to load'))
      }
    }

    void start()

    return () => {
      cancelled = true
      if (holdIntervalRef.current !== null) {
        window.clearInterval(holdIntervalRef.current)
        holdIntervalRef.current = null
      }
      stop()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current !== null) {
        window.clearInterval(holdIntervalRef.current)
        holdIntervalRef.current = null
      }
      if (modelRef.current) {
        modelRef.current.dispose()
        modelRef.current = null
      }
    }
  }, [])

  const totalSamples = Object.values(dataset).reduce((sum, samples) => sum + samples.length, 0)
  const selectedCount = dataset[selectedLabel]?.length ?? 0
  const labelsWithSamples = labels.filter((label) => (dataset[label]?.length ?? 0) > 0)
  const currentStableSign =
    prediction.tone === 'ok' && prediction.label !== '—' && prediction.label !== 'Low confidence'
      ? prediction.label
      : null
  const phrase = history.map((entry) => entry.label).join(' ')

  const recordSample = () => {
    const label = clampLabel(selectedLabelRef.current)
    if (!label) {
      setCaptureMessage('Select or add a label before recording.')
      setCaptureTone('error')
      return
    }
    if (latestHandsRef.current < 1 || !hasHandData(latestFeaturesRef.current)) {
      setCaptureMessage('No hand detected. Show a hand in frame to record a sample.')
      setCaptureTone('error')
      return
    }

    const sample: Sample = {
      label,
      features: [...latestFeaturesRef.current],
      createdAt: new Date().toISOString(),
    }

    setDataset((prev) => {
      const existing = prev[label] ?? []
      return { ...prev, [label]: [...existing, sample] }
    })
    setCaptureMessage(`Recorded 1 sample for "${label}".`)
    setCaptureTone('ok')
  }

  const startHoldCapture = () => {
    if (holdIntervalRef.current !== null) return
    setIsHolding(true)
    recordSample()
    holdIntervalRef.current = window.setInterval(() => {
      recordSample()
    }, 350)
  }

  const stopHoldCapture = () => {
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current)
      holdIntervalRef.current = null
    }
    setIsHolding(false)
  }

  const addLabel = () => {
    const label = clampLabel(customLabel)
    if (!label) return
    setLabels((prev) => (prev.includes(label) ? prev : [...prev, label]))
    setSelectedLabel(label)
    setCustomLabel('')
  }

  const clearLabelSamples = (label: string) => {
    setDataset((prev) => {
      if (!prev[label]) return prev
      const next = { ...prev }
      delete next[label]
      return next
    })
    setCaptureMessage(`Cleared samples for "${label}".`)
    setCaptureTone('info')
  }

  const clearAllSamples = () => {
    setDataset({})
    setCaptureMessage('Cleared all recorded samples.')
    setCaptureTone('info')
  }

  const handleExport = () => {
    const payload: Dataset = {}
    for (const label of labels) {
      const samples = dataset[label]
      if (samples && samples.length > 0) payload[label] = samples
    }
    for (const [label, samples] of Object.entries(dataset)) {
      if (!payload[label] && samples.length > 0) payload[label] = samples
    }
    downloadJson('ishaara-dataset.json', payload)
    setCaptureMessage('Dataset exported as JSON.')
    setCaptureTone('ok')
  }

  const handleImport = async (file: File | null) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      const imported = parseImportedDataset(parsed)
      const importedLabels = Object.keys(imported)
      if (importedLabels.length === 0) {
        throw new Error('No valid samples found in the JSON file.')
      }

      setDataset((prev) => {
        const next: Dataset = { ...prev }
        for (const [label, samples] of Object.entries(imported)) {
          next[label] = [...(next[label] ?? []), ...samples]
        }
        return next
      })
      setLabels((prev) => {
        const merged = [...prev]
        for (const label of importedLabels) {
          if (!merged.includes(label)) merged.push(label)
        }
        return merged
      })
      setSelectedLabel((prev) => prev || importedLabels[0])
      setCaptureMessage(`Imported ${importedLabels.length} label(s) from dataset.`)
      setCaptureTone('ok')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to import dataset.'
      setCaptureMessage(message)
      setCaptureTone('error')
    }
  }

  const trainModel = async () => {
    if (isTraining) return

    const usableLabels = labels.filter((label) => (dataset[label]?.length ?? 0) > 0)
    if (usableLabels.length < 2) {
      setTraining({
        tone: 'error',
        message: 'Need at least 2 signs with recorded samples before training.',
        epoch: 0,
        totalEpochs: 0,
        loss: null,
        accuracy: null,
      })
      return
    }

    const trainingSamples: Array<{ label: string; features: number[] }> = []
    for (const label of usableLabels) {
      const samples = dataset[label] ?? []
      for (const sample of samples) {
        if (sample.features.length === FEATURE_SIZE && sample.features.every(isFiniteNumber)) {
          trainingSamples.push({ label, features: sample.features })
        }
      }
    }

    const labelsInSamples = Array.from(new Set(trainingSamples.map((sample) => sample.label)))
    if (labelsInSamples.length < 2 || trainingSamples.length < 4) {
      setTraining({
        tone: 'error',
        message: 'Need at least 2 labeled signs and enough samples to train.',
        epoch: 0,
        totalEpochs: 0,
        loss: null,
        accuracy: null,
      })
      return
    }

    shuffleInPlace(trainingSamples)

    const labelToIndex = new Map<string, number>()
    for (const label of usableLabels) {
      labelToIndex.set(label, labelToIndex.size)
    }

    const xsData: number[][] = []
    const ysData: number[] = []
    for (const sample of trainingSamples) {
      const labelIndex = labelToIndex.get(sample.label)
      if (labelIndex === undefined) continue
      xsData.push(sample.features)
      ysData.push(labelIndex)
    }

    if (xsData.length < 4 || new Set(ysData).size < 2) {
      setTraining({
        tone: 'error',
        message: 'Training data is insufficient after validation. Record more samples.',
        epoch: 0,
        totalEpochs: 0,
        loss: null,
        accuracy: null,
      })
      return
    }

    setIsTraining(true)
    setPredictionEnabled(false)
    predictionEnabledRef.current = false
    predictionBufferRef.current = []
    lastStableLabelRef.current = null
    lastStableAtRef.current = 0
    neutralChecksRef.current = 0
    lastPredictionUiRef.current = null
    setPrediction({
      label: '—',
      confidence: 0,
      status: 'Training in progress. Live prediction paused.',
      tone: 'info',
    })

    const totalEpochs = 30
    setTraining({
      tone: 'info',
      message: `Training model on ${xsData.length} samples (${labelToIndex.size} signs)...`,
      epoch: 0,
      totalEpochs,
      loss: null,
      accuracy: null,
    })

    let xs: tf.Tensor2D | null = null
    let ys: tf.Tensor2D | null = null
    let nextModel: tf.Sequential | null = null

    try {
      xs = tf.tensor2d(xsData, [xsData.length, FEATURE_SIZE])
      ys = tf.oneHot(tf.tensor1d(ysData, 'int32'), labelToIndex.size) as tf.Tensor2D

      nextModel = tf.sequential()
      nextModel.add(tf.layers.dense({ inputShape: [FEATURE_SIZE], units: 64, activation: 'relu' }))
      nextModel.add(tf.layers.dropout({ rate: 0.15 }))
      nextModel.add(tf.layers.dense({ units: 32, activation: 'relu' }))
      nextModel.add(tf.layers.dense({ units: labelToIndex.size, activation: 'softmax' }))
      nextModel.compile({
        optimizer: tf.train.adam(0.001),
        loss: 'categoricalCrossentropy',
        metrics: ['accuracy'],
      })

      const xTrain = xs
      const yTrain = ys
      const historyResult = await nextModel.fit(xTrain, yTrain, {
        epochs: totalEpochs,
        batchSize: Math.min(16, xsData.length),
        shuffle: true,
        callbacks: {
          onEpochEnd: async (epoch, logs) => {
            const loss = typeof logs?.loss === 'number' ? logs.loss : null
            const accuracy = typeof logs?.acc === 'number' ? logs.acc : typeof logs?.accuracy === 'number' ? logs.accuracy : null
            setTraining({
              tone: 'info',
              message: `Training... epoch ${epoch + 1}/${totalEpochs}`,
              epoch: epoch + 1,
              totalEpochs,
              loss,
              accuracy,
            })
          },
        },
      })

      const lossHistory = historyResult.history.loss ?? []
      const accHistory = (historyResult.history.acc ?? historyResult.history.accuracy ?? []) as number[]
      const finalLossRaw = lossHistory[lossHistory.length - 1]
      const finalAccRaw = accHistory[accHistory.length - 1]
      const finalLoss = typeof finalLossRaw === 'number' ? finalLossRaw : null
      const finalAccuracy = typeof finalAccRaw === 'number' ? finalAccRaw : null

      if (modelRef.current) {
        modelRef.current.dispose()
      }
      modelRef.current = nextModel
      modelLabelsRef.current = Array.from(labelToIndex.keys())

      let savedMessage = ''
      try {
        await nextModel.save(MODEL_STORAGE_KEY)
        savedMessage = ` Saved to ${MODEL_STORAGE_KEY}.`
      } catch (saveErr) {
        const saveMessage = saveErr instanceof Error ? saveErr.message : 'unknown save error'
        savedMessage = ` (Local model save failed: ${saveMessage})`
        console.warn('[ISHAARA] Failed to save trained model to localStorage.', saveErr)
      }
      nextModel = null

      setModelReady(true)
      setTrainedLabelCount(labelToIndex.size)
      setMode('translate')
      setTraining({
        tone: 'ok',
        message: `Model ready. Trained on ${xsData.length} samples across ${labelToIndex.size} signs (training split only).${savedMessage}`,
        epoch: totalEpochs,
        totalEpochs,
        loss: finalLoss,
        accuracy: finalAccuracy,
      })
      setPrediction({
        label: '—',
        confidence: 0,
        status: 'Model ready. Start live prediction when ready.',
        tone: 'info',
      })
    } catch (err) {
      if (nextModel) {
        nextModel.dispose()
      }
      const message = err instanceof Error ? err.message : 'Training failed.'
      setTraining({
        tone: 'error',
        message: `Training failed: ${message}`,
        epoch: 0,
        totalEpochs,
        loss: null,
        accuracy: null,
      })
    } finally {
      xs?.dispose()
      ys?.dispose()
      setIsTraining(false)
    }
  }

  const togglePrediction = () => {
    if (!modelReady || !modelRef.current) {
      setPrediction({
        label: '—',
        confidence: 0,
        status: 'Train a model before starting live prediction.',
        tone: 'error',
      })
      return
    }

    setPredictionEnabled((prev) => {
      const next = !prev
      predictionEnabledRef.current = next
      predictionBufferRef.current = []
      lastStableLabelRef.current = null
      lastStableAtRef.current = 0
      neutralChecksRef.current = 0
      lastPredictionUiRef.current = null
      setPrediction({
        label: '—',
        confidence: 0,
        status: next ? 'Live prediction active. Show a sign to the camera.' : 'Live prediction stopped.',
        tone: 'info',
      })
      return next
    })
  }

  const handleSpeak = () => {
    if (currentStableSign) {
      const spoke = speakLabel(currentStableSign, true)
      if (spoke) {
        lastSpokenLabelRef.current = currentStableSign
        lastSpokenAtRef.current = Date.now()
      }
      return
    }
    setSpeechNotice('No stable sign to speak yet.')
  }

  const handleSpeakSentence = () => {
    const text = phrase.trim()
    if (!text) {
      setSpeechNotice('No sentence to speak yet.')
      return
    }
    const spoke = speakLabel(text, true)
    if (spoke) {
      lastSpokenLabelRef.current = text
      lastSpokenAtRef.current = Date.now()
    }
  }

  const clearHistory = () => {
    setHistory([])
    lastStableLabelRef.current = null
    setSpeechNotice('History cleared.')
  }

  const copyHistory = async () => {
    const text = phrase.trim()
    if (!text) {
      setCopyNotice('Nothing to copy yet.')
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopyNotice('Copied sentence to clipboard.')
    } catch {
      setCopyNotice('Could not copy to clipboard.')
    }
  }

  useEffect(() => {
    if (!copyNotice) return
    const id = window.setTimeout(() => setCopyNotice(''), 1800)
    return () => window.clearTimeout(id)
  }, [copyNotice])

  const cameraPillTone: StatusTone = cameraTone
  const handsPillTone: StatusTone = handsDetected > 0 ? 'ok' : 'info'
  const modelPillTone: StatusTone = modelReady ? 'ok' : modelStatus.includes('failed') ? 'error' : 'info'
  const modelPillValue = modelReady ? `Ready (${trainedLabelCount})` : modelStatus === 'Model ready' ? 'Tracker ready' : modelStatus

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 lg:h-screen lg:overflow-hidden">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 sm:px-6 lg:h-full lg:min-h-0">
        <header className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/30">
              <span className="text-sm font-bold tracking-wide text-cyan-300">IS</span>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.28em] text-cyan-400 uppercase">ISHAARA</p>
              <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Sign to Speech <span className="text-slate-500">prototype</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/70 p-1">
              <button
                type="button"
                onClick={() => setMode('translate')}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  mode === 'translate'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Translate
              </button>
              <button
                type="button"
                onClick={() => setMode('studio')}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  mode === 'studio'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Model Studio
              </button>
            </div>
            <div className="hidden rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1 text-xs text-slate-400 sm:block">
              {totalSamples} samples
            </div>
          </div>
        </header>

        <div className="mt-4 grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-2">
          <section className="flex min-h-0 flex-col rounded-2xl border border-slate-800 bg-slate-900/40 p-3">
            <div className="flex items-center justify-between gap-3 px-1 pb-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-slate-200 uppercase">Live Camera</p>
                <p className="text-xs text-slate-500">MediaPipe hand landmarks overlay</p>
              </div>
              <div className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${
                predictionEnabled ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30' : 'bg-slate-400/10 text-slate-400 ring-slate-500/30'
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${predictionEnabled ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                {predictionEnabled ? 'Prediction live' : 'Prediction off'}
              </div>
            </div>

            <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-xl bg-black lg:min-h-0">
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                autoPlay
                playsInline
                muted
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/55 px-2.5 py-1 text-[11px] font-medium tracking-wide text-slate-200 backdrop-blur">
                LIVE FEED + LANDMARKS
              </div>
              {mode === 'translate' && (
                <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                  <div className="rounded-lg bg-black/60 px-3 py-2 backdrop-blur">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Detected</p>
                    <p className="text-lg font-semibold text-white">{currentStableSign ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-black/60 px-3 py-2 backdrop-blur">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Confidence</p>
                    <p className="text-lg font-semibold text-cyan-300">{formatPercent(prediction.confidence)}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <StatusPill label="Camera" value={cameraStatus} tone={cameraPillTone} />
              <StatusPill label="Hands" value={String(handsDetected)} tone={handsPillTone} />
              <StatusPill label="Model" value={modelPillValue} tone={modelPillTone} />
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                <span className="font-medium text-red-100">Error: </span>
                <span className="break-words text-red-200/90">{error}</span>
              </div>
            )}
          </section>

          <section className="min-h-0 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 lg:overflow-auto">
            {mode === 'translate' ? (
              <div className="flex h-full min-h-0 flex-col">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.2em] text-cyan-400 uppercase">Live Translation</p>
                    <h2 className="mt-1 text-lg font-semibold text-white">Recognized sign output</h2>
                  </div>
                  <button
                    type="button"
                    onClick={togglePrediction}
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      predictionEnabled
                        ? 'border-orange-400/60 bg-orange-400/10 text-orange-200 hover:bg-orange-400/20'
                        : 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                    }`}
                  >
                    {predictionEnabled ? 'Stop prediction' : 'Start prediction'}
                  </button>
                </div>

                <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">Recognized sign</p>
                  <div className="mt-3 flex min-h-[96px] items-end justify-between gap-4">
                    <p className="text-5xl font-semibold tracking-tight text-white sm:text-6xl">
                      {currentStableSign ?? '—'}
                    </p>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Confidence</p>
                      <p className="mt-1 text-2xl font-semibold text-cyan-300">{formatPercent(prediction.confidence)}</p>
                    </div>
                  </div>

                  <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-[width] duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, prediction.confidence * 100))}%` }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className={`text-sm ${prediction.tone === 'error' ? 'text-red-300' : prediction.tone === 'ok' ? 'text-emerald-300' : 'text-slate-400'}`}>
                      {prediction.status}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoSpeak((prev) => !prev)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          autoSpeak
                            ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        Auto-Speak: {autoSpeak ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSpeak}
                        className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                      >
                        Speak
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {speechSupported ? speechNotice : 'Speech synthesis is not supported in this browser.'}
                  </p>
                </div>

                <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">Recognized Sentence / History</p>
                      <p className="mt-1 text-xs text-slate-500">Stable signs appear here in order.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSpeakSentence}
                        className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/20"
                      >
                        Speak Sentence
                      </button>
                      <button
                        type="button"
                        onClick={() => { void copyHistory() }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={clearHistory}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 min-h-[72px] flex-1 overflow-auto rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                    {history.length === 0 ? (
                      <p className="text-sm text-slate-500">No recognized signs yet. Start prediction and hold a sign steady.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {history.map((entry) => (
                          <span
                            key={entry.id}
                            className="inline-flex items-center rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-sm text-cyan-100"
                            title={`${formatPercent(entry.confidence)} confidence`}
                          >
                            {entry.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {phrase ? `Sentence: ${phrase}` : copyNotice || 'Copy exports the sentence as plain text.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.2em] text-cyan-400 uppercase">Model Studio</p>
                    <h2 className="mt-1 text-lg font-semibold text-white">Record, train, and manage dataset</h2>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-right">
                    <div className="text-[10px] uppercase tracking-wide text-slate-500">Total samples</div>
                    <div className="text-base font-semibold text-cyan-300">{totalSamples}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">Sign labels</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {labelsWithSamples.length}/{labels.length} labels have samples. Low-sample labels (&lt; {LOW_SAMPLE_THRESHOLD}) are highlighted.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {labels.map((label) => {
                      const count = dataset[label]?.length ?? 0
                      const active = label === selectedLabel
                      const low = count < LOW_SAMPLE_THRESHOLD
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setSelectedLabel(label)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition ${
                            active
                              ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-100'
                              : low
                                ? 'border-amber-500/30 bg-amber-500/5 text-amber-100 hover:border-amber-400/50'
                                : 'border-slate-700 bg-slate-950/40 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span>{label}</span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                            active
                              ? 'bg-cyan-400/15 text-cyan-100'
                              : low
                                ? 'bg-amber-400/15 text-amber-200'
                                : 'bg-slate-800 text-slate-400'
                          }`}>
                            {count}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addLabel()
                        }
                      }}
                      placeholder="Add a sign label"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={addLabel}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">Sample recording</p>
                      <p className="mt-1 text-sm text-slate-400">
                        Active label: <span className="font-medium text-white">{selectedLabel || 'None'}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Samples for label</p>
                      <p className="text-lg font-semibold text-emerald-300">{selectedCount}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={recordSample}
                      className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      Record sample
                    </button>
                    <button
                      type="button"
                      onPointerDown={startHoldCapture}
                      onPointerUp={stopHoldCapture}
                      onPointerLeave={stopHoldCapture}
                      onPointerCancel={stopHoldCapture}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        isHolding
                          ? 'border-orange-400/60 bg-orange-400/15 text-orange-200'
                          : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                      }`}
                    >
                      {isHolding ? 'Recording...' : 'Hold to capture'}
                    </button>
                    <button
                      type="button"
                      onClick={() => clearLabelSamples(selectedLabel)}
                      className="rounded-lg border border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                    >
                      Clear label
                    </button>
                    <button
                      type="button"
                      onClick={clearAllSamples}
                      className="rounded-lg border border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                    >
                      Clear all
                    </button>
                  </div>
                  <p className={`mt-3 text-sm ${captureTone === 'error' ? 'text-red-300' : captureTone === 'ok' ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {captureMessage}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">Train model</p>
                      <p className="mt-1 text-sm text-slate-400">Train a small in-browser classifier on the recorded samples.</p>
                    </div>
                    <div className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${modelReady ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/30' : 'bg-slate-400/10 text-slate-300 ring-slate-500/30'}`}>
                      {modelReady ? `Ready (${trainedLabelCount} signs)` : 'Not trained'}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => { void trainModel() }}
                      disabled={isTraining}
                      className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isTraining ? 'Training...' : 'Train model'}
                    </button>
                    <button
                      type="button"
                      onClick={togglePrediction}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        predictionEnabled
                          ? 'border-orange-400/60 bg-orange-400/10 text-orange-200 hover:bg-orange-400/20'
                          : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                      }`}
                    >
                      {predictionEnabled ? 'Stop prediction' : 'Start prediction'}
                    </button>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <MiniStat label="Epoch" value={`${training.epoch}/${training.totalEpochs || '—'}`} />
                    <MiniStat label="Loss (train)" value={training.loss !== null ? training.loss.toFixed(4) : '—'} />
                    <MiniStat label="Accuracy (train)" value={training.accuracy !== null ? formatPercent(training.accuracy) : '—'} />
                  </div>
                  <p className={`mt-3 text-sm ${training.tone === 'error' ? 'text-red-300' : training.tone === 'ok' ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {training.message}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">Dataset</p>
                      <p className="mt-1 text-sm text-slate-400">Export or import samples as JSON. Auto-saved in this browser.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleExport}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800"
                      >
                        Export JSON
                      </button>
                      <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800">
                        Import JSON
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null
                            void handleImport(file)
                            e.currentTarget.value = ''
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

function StatusPill({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: StatusTone
}) {
  const toneClasses: Record<StatusTone, string> = {
    info: 'bg-slate-400/10 text-slate-300 ring-slate-500/30',
    ok: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30',
    error: 'bg-red-400/10 text-red-300 ring-red-400/30',
  }
  const dotClasses: Record<StatusTone, string> = {
    info: 'bg-slate-400',
    ok: 'bg-emerald-400',
    error: 'bg-red-400',
  }

  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs ring-1 ring-inset ${toneClasses[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClasses[tone]}`} />
      <span className="text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-sm text-slate-200">{value}</p>
    </div>
  )
}

export default App
