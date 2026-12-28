import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Track } from '../types'

type AudioContextValue = {
  currentTrack: Track | null
  queue: Track[]
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  playTrack: (track: Track, nextQueue?: Track[]) => Promise<void>
  togglePlay: () => Promise<void>
  nextTrack: () => Promise<void>
  previousTrack: () => Promise<void>
  seek: (time: number) => void
  setVolume: (value: number) => void
}

const AudioContext = createContext<AudioContextValue | null>(null)

export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const queueRef = useRef<Track[]>([])
  const indexRef = useRef(0)
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null)
  const [queue, setQueue] = useState<Track[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.78)

  const playTrack = useCallback(async (track: Track, nextQueue?: Track[]) => {
    const audio = audioRef.current
    if (!audio) return
    const next = nextQueue?.length ? nextQueue : [track]
    const index = Math.max(0, next.findIndex((item) => item.id === track.id))
    queueRef.current = next
    indexRef.current = index
    setQueue(next)
    setCurrentTrack(track)
    setCurrentTime(0)
    audio.src = track.previewUrl
    audio.load()
    try {
      await audio.play()
      setIsPlaying(true)
    } catch {
      setIsPlaying(false)
    }
  }, [])

  const playIndex = useCallback(async (index: number) => {
    const track = queueRef.current[index]
    if (track) await playTrack(track, queueRef.current)
  }, [playTrack])

  const nextTrack = useCallback(async () => {
    if (!queueRef.current.length) return
    await playIndex((indexRef.current + 1) % queueRef.current.length)
  }, [playIndex])

  const previousTrack = useCallback(async () => {
    if (!queueRef.current.length) return
    await playIndex((indexRef.current - 1 + queueRef.current.length) % queueRef.current.length)
  }, [playIndex])

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (audio.paused) {
      try {
        await audio.play()
        setIsPlaying(true)
      } catch {
        setIsPlaying(false)
      }
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }, [currentTrack])

  const seek = useCallback((time: number) => {
    if (audioRef.current) audioRef.current.currentTime = time
    setCurrentTime(time)
  }, [])

  const setVolume = useCallback((value: number) => {
    const nextValue = Math.min(1, Math.max(0, value))
    setVolumeState(nextValue)
    if (audioRef.current) audioRef.current.volume = nextValue
  }, [])

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.volume = volume
    audioRef.current = audio
    const handleTime = () => setCurrentTime(audio.currentTime)
    const handleMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 30)
    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    const handleEnded = () => {
      if (queueRef.current.length > 1) void playIndex((indexRef.current + 1) % queueRef.current.length)
      else {
        setIsPlaying(false)
        setCurrentTime(0)
      }
    }
    audio.addEventListener('timeupdate', handleTime)
    audio.addEventListener('loadedmetadata', handleMetadata)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)
    return () => {
      audio.pause()
      audio.removeEventListener('timeupdate', handleTime)
      audio.removeEventListener('loadedmetadata', handleMetadata)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
      audioRef.current = null
    }
  }, [playIndex])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  const value = useMemo(() => ({ currentTrack, queue, isPlaying, currentTime, duration, volume, playTrack, togglePlay, nextTrack, previousTrack, seek, setVolume }), [currentTrack, queue, isPlaying, currentTime, duration, volume, playTrack, togglePlay, nextTrack, previousTrack, seek, setVolume])
  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
}

export function useAudio() {
  const value = useContext(AudioContext)
  if (!value) throw new Error('useAudio must be used inside AudioProvider')
  return value
}
