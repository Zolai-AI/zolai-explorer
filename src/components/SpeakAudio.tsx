import { useCallback, useRef, useState, type RefObject } from 'react'
import { playableAudioUrl } from '../lib/ttsAudio'

type SpeakAudioState = {
  audioRef: RefObject<HTMLAudioElement | null>
  audioSrc: string | null
  playing: boolean
  attach: (audioUrl: string) => void
  attachAndPlay: (audioUrl: string, fallbackUrl?: string | null) => void
  play: () => void
  fallbackSrc: string | null
  clear: () => void
  onPlay: () => void
  onPause: () => void
  onEnded: () => void
  onError: () => boolean
}

/**
 * Shared TTS playback. The `<audio>` element stays mounted so `play()` is not
 * called before the node exists, which is how Word, IPA and TTS previously
 * dropped the first clip.
 *
 * `play()` after an async synthesize may still be blocked by autoplay policy;
 * the same Speak/Replay (or Play transcript) button is the fallback, and
 * `playing` tracks the element rather than a request flag that a `finally`
 * block would clear immediately.
 *
 * Cache-hit Speak must call `attachAndPlay` from the click path so the src is
 * on the element before `play()`, not after a later effect.
 */
export function useSpeakPlayback(): SpeakAudioState {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const srcRef = useRef<string | null>(null)
  const fallbackRef = useRef<string | null>(null)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)

  const startPlayback = useCallback((src: string) => {
    const el = audioRef.current
    if (!el) return
    if (el.getAttribute('src') !== src) {
      el.src = src
    }
    el.currentTime = 0
    void el.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    )
  }, [])

  const attach = useCallback((audioUrl: string, fallbackUrl?: string | null) => {
    const src = playableAudioUrl(audioUrl)
    srcRef.current = src
    fallbackRef.current = fallbackUrl ?? null
    setAudioSrc(src)
    setFallbackSrc(fallbackUrl ?? null)
  }, [])

  const attachAndPlay = useCallback(
    (audioUrl: string, fallbackUrl?: string | null) => {
      const src = playableAudioUrl(audioUrl)
      srcRef.current = src
      fallbackRef.current = fallbackUrl ?? null
      setAudioSrc(src)
      setFallbackSrc(fallbackUrl ?? null)
      startPlayback(src)
    },
    [startPlayback],
  )

  const play = useCallback(() => {
    const src = srcRef.current
    if (!src) return
    startPlayback(src)
  }, [startPlayback])

  const clear = useCallback(() => {
    const el = audioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
    }
    srcRef.current = null
    fallbackRef.current = null
    setAudioSrc(null)
    setFallbackSrc(null)
    setPlaying(false)
  }, [])

  const onError = useCallback(() => {
    const fallback = fallbackRef.current
    const current = srcRef.current
    if (fallback && current !== fallback) {
      srcRef.current = fallback
      setAudioSrc(fallback)
      startPlayback(fallback)
      return true
    }
    setPlaying(false)
    return false
  }, [startPlayback])

  return {
    audioRef,
    audioSrc,
    fallbackSrc,
    playing,
    attach,
    attachAndPlay,
    play,
    clear,
    onError,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
  }
}

export function SpeakAudio({
  audioRef,
  audioSrc,
  playback,
  onError,
}: {
  audioRef: RefObject<HTMLAudioElement | null>
  audioSrc: string | null
  playback: Pick<SpeakAudioState, 'onPlay' | 'onPause' | 'onEnded' | 'onError'>
  onError: (message: string) => void
}) {
  return (
    <audio
      ref={audioRef}
      className="hidden"
      preload="auto"
      onPlay={playback.onPlay}
      onPause={playback.onPause}
      onEnded={playback.onEnded}
      onError={() => {
        if (playback.onError()) return
        playback.onPause()
        if (audioSrc) onError('The synthesized audio could not be played.')
      }}
    />
  )
}
