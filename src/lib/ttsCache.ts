import { playableAudioUrl } from './ttsAudio'

/**
 * Client cache of previously synthesized TTS clips.
 *
 * A Speak click with the same text/voice/language/speed/format must replay the
 * stored WAV instead of POSTing `/tts/synthesize` again. The cache never
 * invents audio: it only keeps bytes and URLs the synthesis surface already
 * returned. IndexedDB holds the blob plus the original `audio_url` so a reload
 * still plays after the server file is gone; the in-memory map holds object
 * URLs so a hydrated hit can `play()` in the same user gesture.
 *
 * Vitest runs in Node, where IndexedDB is absent — then every persistent
 * operation falls back to memory. Tests may inject a store.
 */

export type TtsCacheParams = {
  text: string
  voice?: string
  language?: string
  speed?: number
  format?: string
}

export type TtsNormalizedParams = {
  text: string
  voice: string
  language: string
  speed: number
  format: string
}

/** Bytes and the server URL that produced them. `blob` is null only after a CORS miss. */
export type TtsStoredClip = {
  key: string
  params: TtsNormalizedParams
  audioUrl: string
  blob: Blob | null
  durationSeconds: number | null
}

/** What a caller needs to attach to an `<audio>` element. */
export type TtsCachedClip = TtsStoredClip & {
  /** Same-origin or API-origin WAV URL used as the primary `<audio>` source. */
  playableUrl: string
  /** Object URL for the stored bytes, used only if the remote WAV fails to load. */
  blobUrl: string | null
}

export type TtsCacheStore = {
  get(key: string): Promise<TtsStoredClip | undefined>
  put(clip: TtsStoredClip): Promise<void>
  delete(key: string): Promise<void>
  all(): Promise<TtsStoredClip[]>
}

const DEFAULT_VOICE = 'zolai-default'
const DEFAULT_LANGUAGE = 'ctd'
const DEFAULT_SPEED = 1
const DEFAULT_FORMAT = 'wav'

const DB_NAME = 'zolai.ttsCache'
const DB_STORE = 'clips'
const DB_VERSION = 1

export function normalizeTtsParams(params: TtsCacheParams): TtsNormalizedParams {
  const speed = params.speed ?? DEFAULT_SPEED
  return {
    text: params.text.trim(),
    voice: (params.voice ?? DEFAULT_VOICE).trim().toLowerCase(),
    language: (params.language ?? DEFAULT_LANGUAGE).trim().toLowerCase(),
    speed: Number.isFinite(speed) ? speed : DEFAULT_SPEED,
    format: (params.format ?? DEFAULT_FORMAT).trim().toLowerCase(),
  }
}

/** Stable key: trimmed text plus canonical voice/language/format and speed. */
export function ttsCacheKey(params: TtsCacheParams): string {
  const normalized = normalizeTtsParams(params)
  return JSON.stringify([
    normalized.text,
    normalized.voice,
    normalized.language,
    String(normalized.speed),
    normalized.format,
  ])
}

function createMemoryStore(): TtsCacheStore {
  const rows = new Map<string, TtsStoredClip>()
  return {
    async get(key) {
      return rows.get(key)
    },
    async put(clip) {
      rows.set(clip.key, clip)
    },
    async delete(key) {
      rows.delete(key)
    },
    async all() {
      return [...rows.values()]
    },
  }
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

function openTtsCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE, { keyPath: 'key' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
  })
}

function createIdbStore(): TtsCacheStore {
  return {
    async get(key) {
      const db = await openTtsCacheDb()
      try {
        const tx = db.transaction(DB_STORE, 'readonly')
        const row = await idbRequest(tx.objectStore(DB_STORE).get(key))
        return row as TtsStoredClip | undefined
      } finally {
        db.close()
      }
    },
    async put(clip) {
      const db = await openTtsCacheDb()
      try {
        const tx = db.transaction(DB_STORE, 'readwrite')
        await idbRequest(tx.objectStore(DB_STORE).put(clip))
      } finally {
        db.close()
      }
    },
    async delete(key) {
      const db = await openTtsCacheDb()
      try {
        const tx = db.transaction(DB_STORE, 'readwrite')
        await idbRequest(tx.objectStore(DB_STORE).delete(key))
      } finally {
        db.close()
      }
    },
    async all() {
      const db = await openTtsCacheDb()
      try {
        const tx = db.transaction(DB_STORE, 'readonly')
        const rows = await idbRequest(tx.objectStore(DB_STORE).getAll())
        return rows as TtsStoredClip[]
      } finally {
        db.close()
      }
    },
  }
}

function defaultStore(): TtsCacheStore {
  return typeof indexedDB === 'undefined' ? memoryFallbackStore : createIdbStore()
}

const memoryFallbackStore = createMemoryStore()
let storeOverride: TtsCacheStore | null = null
const memory = new Map<string, TtsCachedClip>()

function store(): TtsCacheStore {
  return storeOverride ?? defaultStore()
}

function revokePlayableUrl(url: string | undefined): void {
  if (!url || !url.startsWith('blob:')) return
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url)
  }
}

function objectUrlFor(blob: Blob): string | null {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null
  return URL.createObjectURL(blob)
}

function remember(stored: TtsStoredClip, remotePlayableUrl: string): TtsCachedClip {
  const previous = memory.get(stored.key)
  if (previous) {
    revokePlayableUrl(previous.playableUrl)
    revokePlayableUrl(previous.blobUrl ?? undefined)
  }
  const remote = playableAudioUrl(remotePlayableUrl || stored.audioUrl)
  const blobUrl = stored.blob !== null ? objectUrlFor(stored.blob) : null
  // Play the server WAV. Studio CSP allows 'self' / the API origin; blob: media
  // is rejected unless media-src lists blob:, which the local one-port host does not.
  const playableUrl = remote || blobUrl || ''
  const cached: TtsCachedClip = { ...stored, playableUrl, blobUrl }
  memory.set(stored.key, cached)
  return cached
}

/** Inject a store in tests. `null` restores the default (IDB or memory). */
export function setTtsCacheStore(next: TtsCacheStore | null): void {
  storeOverride = next
}

export function createTtsMemoryStore(): TtsCacheStore {
  return createMemoryStore()
}

/** Drop in-memory object URLs. Tests call this between cases. */
export function resetTtsCacheMemory(): void {
  for (const clip of memory.values()) {
    revokePlayableUrl(clip.playableUrl)
    revokePlayableUrl(clip.blobUrl ?? undefined)
  }
  memory.clear()
}

/**
 * Sync memory lookup. After `hydrateTtsCache`, a blob hit is available on the
 * click path so `play()` can run in the same user gesture.
 */
export function peekTtsCache(params: TtsCacheParams): TtsCachedClip | undefined {
  return memory.get(ttsCacheKey(params))
}

/** Memory hits that can play without another synthesis request. */
export function peekCachedClip(params: TtsCacheParams): TtsCachedClip | undefined {
  const hit = peekTtsCache(params)
  if (hit?.playableUrl) return hit
  return undefined
}

/** @deprecated Use peekCachedClip — playback now uses the stored remote URL. */
export function peekCachedBlob(params: TtsCacheParams): TtsCachedClip | undefined {
  return peekCachedClip(params)
}

export async function lookupTtsCache(params: TtsCacheParams): Promise<TtsCachedClip | undefined> {
  const key = ttsCacheKey(params)
  const mem = memory.get(key)
  if (mem) return mem
  const stored = await store().get(key)
  if (!stored) return undefined
  return remember(stored, stored.audioUrl)
}

export async function putTtsCache(
  params: TtsCacheParams,
  input: {
    audioUrl: string
    blob: Blob | null
    durationSeconds?: number | null
    remotePlayableUrl: string
  },
): Promise<TtsCachedClip> {
  const normalized = normalizeTtsParams(params)
  const stored: TtsStoredClip = {
    key: ttsCacheKey(normalized),
    params: normalized,
    audioUrl: input.audioUrl,
    blob: input.blob,
    durationSeconds: input.durationSeconds ?? null,
  }
  try {
    await store().put(stored)
  } catch {
    // Quota or IDB failure: keep the memory copy so this session still replays.
  }
  return remember(stored, input.remotePlayableUrl)
}

export async function invalidateTtsCache(params: TtsCacheParams): Promise<void> {
  const key = ttsCacheKey(params)
  const previous = memory.get(key)
  if (previous) {
    revokePlayableUrl(previous.playableUrl)
    revokePlayableUrl(previous.blobUrl ?? undefined)
  }
  memory.delete(key)
  try {
    await store().delete(key)
  } catch {
    // A failed delete still dropped the memory copy; the next miss regenerates.
  }
}

/** Load every stored clip into the memory map. Safe to call more than once. */
export async function hydrateTtsCache(): Promise<void> {
  let rows: TtsStoredClip[] = []
  try {
    rows = await store().all()
  } catch {
    return
  }
  for (const row of rows) {
    if (memory.has(row.key)) continue
    remember(row, row.audioUrl)
  }
}
