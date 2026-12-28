import { useEffect, useMemo, useRef, useState } from 'react'
import { Disc3, Headphones, Minus, Pause, Play, Plus, Search, SkipBack, SkipForward, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react'
import rawSeeds from './data/records.json'
import { useAudio } from './context/AudioContext'
import { hydrateAlbum } from './services/itunes'
import type { AlbumRecord, SeedRecord, Track } from './types'

const seeds = rawSeeds as SeedRecord[]
const seedIds = new Set(seeds.map((record) => record.id))
const accentPalette = ['#d9edff', '#ffe2b8', '#ead7e9', '#ffe0db', '#e5defe', '#dce8ff']

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const minutes = Math.floor(seconds / 60)
  const remaining = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${minutes}:${remaining}`
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function initialRecords(): AlbumRecord[] {
  let custom: SeedRecord[] = []
  try {
    const stored = localStorage.getItem('needle-groove-custom')
    if (stored) custom = JSON.parse(stored) as SeedRecord[]
  } catch {
    custom = []
  }
  return [...seeds, ...custom.filter((record) => !seedIds.has(record.id))].map((record) => ({ ...record, tracks: [], loading: true }))
}

function FallbackArtwork({ record, large = false }: { record: AlbumRecord; large?: boolean }) {
  return (
    <div className={`fallback-art ${large ? 'fallback-art-large' : ''}`} style={{ background: `linear-gradient(145deg, ${record.accent}, #faf9f6 70%)` }}>
      <span className="fallback-art-mark">NG</span>
      <span className="fallback-art-title">{record.album}</span>
      <span className="fallback-art-artist">{record.artist}</span>
    </div>
  )
}

function VinylArtwork({ record, selected = false, large = false }: { record: AlbumRecord; selected?: boolean; large?: boolean }) {
  const { currentTrack, isPlaying } = useAudio()
  const active = currentTrack?.recordId === record.id && isPlaying
  return (
    <div className={`vinyl-stage ${large ? 'vinyl-stage-large' : ''} ${selected ? 'is-selected' : ''}`}>
      <div className="vinyl-stage-shadow" />
      <div className={`record-disc ${active ? 'is-spinning' : ''}`} style={record.vinylColor ? { background: `repeating-radial-gradient(circle at center, rgba(255,255,255,.45) 0 1px, rgba(255,255,255,.1) 1px 3px, rgba(0,0,0,.2) 3px 4px), ${record.vinylColor}` } : undefined}>
        <div className="record-disc-label" style={{ backgroundColor: record.accent, ...(record.artworkUrl ? { backgroundImage: `url(${record.artworkUrl})` } : {}) }} />
        <div className="record-disc-hole" />
      </div>
      <div className="record-sleeve">
        {record.artworkUrl ? <img src={record.artworkUrl} alt={`${record.album} by ${record.artist}`} /> : <FallbackArtwork record={record} large={large} />}
      </div>
      <div className="record-sleeve-shine" />
    </div>
  )
}

function RecordCard({ record, index, onOpen }: { record: AlbumRecord; index: number; onOpen: () => void }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio()
  const active = currentTrack?.recordId === record.id && isPlaying
  const hasPreview = record.tracks.length > 0
  const playPreview = (event: React.MouseEvent) => {
    event.stopPropagation()
    if (!hasPreview) return
    if (currentTrack?.id === record.tracks[0].id) void togglePlay()
    else void playTrack(record.tracks[0], record.tracks)
  }
  return (
    <article className={`record-card ${active ? 'is-playing' : ''}`} onClick={onOpen}>
      <div className="record-card-art">
        <VinylArtwork record={record} selected={active} />
        <span className="record-card-index">{String(index + 1).padStart(2, '0')}</span>
        <button className="card-play-button" onClick={playPreview} disabled={!hasPreview} aria-label={active ? 'Pause preview' : `Play ${record.album} preview`} title={active ? 'Pause preview' : `Play ${record.album} preview`}>
          {active ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </button>
        {record.loading && <span className="sync-badge">syncing</span>}
        {record.notFound && <span className="sync-badge sync-badge-muted">offline cover</span>}
      </div>
      <div className="record-card-copy">
        <p className="eyebrow">{record.genre || 'Vinyl archive'}</p>
        <h3>{record.album}</h3>
        <p>{record.artist}</p>
        {record.pressing && <span className="record-edition">{record.pressing}</span>}
      </div>
      <button className="record-card-arrow" onClick={onOpen} aria-label={`Open ${record.album}`}>
        <Plus size={17} />
      </button>
    </article>
  )
}

function TrackRow({ track, index, queue }: { track: Track; index: number; queue: Track[] }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio()
  const isCurrent = currentTrack?.id === track.id
  const handlePlay = () => {
    if (isCurrent) void togglePlay()
    else void playTrack(track, queue)
  }
  return (
    <div className={`track-row ${isCurrent ? 'is-current' : ''}`}>
      <span className="track-number">{String(index + 1).padStart(2, '0')}</span>
      <div className="track-main">
        <span>{track.name}</span>
        <small>{track.artistName}</small>
      </div>
      <span className="track-time">{formatTime((track.durationMs || 30000) / 1000)}</span>
      <button className="track-play" onClick={handlePlay} aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.name}`}>
        {isCurrent && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>
    </div>
  )
}

function AlbumDrawer({ record, onClose }: { record: AlbumRecord | null; onClose: () => void }) {
  if (!record) return null
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio()
  const releaseYear = record.releaseDate ? new Date(record.releaseDate).getFullYear() : record.releaseYear || '—'
  const isAlbumPlaying = currentTrack?.recordId === record.id && isPlaying
  const playAlbum = () => {
    if (!record.tracks.length) return
    if (currentTrack?.recordId === record.id) void togglePlay()
    else void playTrack(record.tracks[0], record.tracks)
  }
  return (
    <div className="drawer-layer" onClick={onClose}>
      <aside className="album-drawer" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-topline">
          <span className="eyebrow"><span className="drawer-status-dot" /> Album detail</span>
          <button className="icon-button" onClick={onClose} aria-label="Close album details"><X size={19} /></button>
        </div>
        <div className="drawer-art-backdrop" style={{ background: `radial-gradient(circle at 50% 35%, ${record.accent}, transparent 56%), linear-gradient(145deg, #e9e9e3, #f6f6f3)` }}>
          <div className="drawer-art-wrap"><VinylArtwork record={record} selected large /></div>
          <span className="drawer-art-index">{String(Math.max(1, 1)).padStart(2, '0')} / VINYL</span>
        </div>
        <div className="drawer-heading">
          <div>
            <p className="eyebrow">{record.genre || 'Personal archive'} · {releaseYear}</p>
            <h2>{record.album}</h2>
            <p>{record.artist}</p>
          </div>
          <Disc3 className="drawer-disc-icon" size={25} strokeWidth={1.3} />
        </div>
        <div className="drawer-meta-grid">
          <div><span>Release</span><strong>{releaseYear}</strong></div>
          <div><span>Genre</span><strong>{record.genre || 'Archive'}</strong></div>
          <div><span>Pressing</span><strong>{record.pressing || 'Standard'}</strong></div>
          <div><span>Previews</span><strong>{record.tracks.length || '—'}</strong></div>
        </div>
        <div className="drawer-actions">
          <button className="drawer-play-button" onClick={playAlbum} disabled={!record.tracks.length}>
            {isAlbumPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            {isAlbumPlaying ? 'Pause album' : 'Play previews'}
          </button>
          <span>{record.loading ? 'Syncing with iTunes' : record.tracks.length ? '30-second previews' : 'Artwork fallback ready'}</span>
        </div>
        <div className="drawer-rule" />
        <div className="drawer-section-label"><span>Preview tracklist</span><span>{record.tracks.length || '—'} tracks</span></div>
        {record.loading ? <div className="empty-tracks"><span className="loading-dot" /> Connecting to iTunes previews…</div> : record.tracks.length ? <div className="track-list">{record.tracks.map((track, index) => <TrackRow key={track.id} track={track} index={index} queue={record.tracks} />)}</div> : <div className="empty-tracks">Preview audio was not returned for this record. The album is still saved in your collection.</div>}
      </aside>
    </div>
  )
}

function AddRecordModal({ onAdd, onClose }: { onAdd: (record: SeedRecord) => void; onClose: () => void }) {
  const [artist, setArtist] = useState('')
  const [album, setAlbum] = useState('')
  const [error, setError] = useState('')
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!artist.trim() || !album.trim()) {
      setError('Add an artist and album name to continue.')
      return
    }
    onAdd({ id: `${slugify(artist)}-${slugify(album)}-${Date.now()}`, artist: artist.trim(), album: album.trim(), accent: accentPalette[Math.floor(Math.random() * accentPalette.length)] })
    onClose()
  }
  return (
    <div className="modal-layer" onClick={onClose}>
      <div className="add-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading"><div><p className="eyebrow">New entry</p><h2>Add a record</h2></div><button className="icon-button" onClick={onClose} aria-label="Close add record form"><X size={19} /></button></div>
        <p className="modal-description">Enter the artist and album. Artwork, metadata and 30-second previews will be fetched from the iTunes Search API.</p>
        <form onSubmit={submit}>
          <label>Artist<input value={artist} onChange={(event) => setArtist(event.target.value)} placeholder="e.g. Sade" autoFocus /></label>
          <label>Album name<input value={album} onChange={(event) => setAlbum(event.target.value)} placeholder="e.g. Love Deluxe" /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button" type="submit"><Plus size={17} /> Add to collection</button>
        </form>
      </div>
    </div>
  )
}

function MiniPlayer() {
  const { currentTrack, isPlaying, currentTime, duration, volume, togglePlay, nextTrack, previousTrack, seek, setVolume } = useAudio()
  if (!currentTrack) return null
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0
  return (
    <div className="mini-player">
      <div className="mini-track"><img src={currentTrack.artworkUrl} alt="" /><div><strong>{currentTrack.name}</strong><span>{currentTrack.artistName}</span></div></div>
      <div className="mini-controls"><button onClick={() => void previousTrack()} aria-label="Previous track"><SkipBack size={17} fill="currentColor" /></button><button className="mini-play" onClick={() => void togglePlay()} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><button onClick={() => void nextTrack()} aria-label="Next track"><SkipForward size={17} fill="currentColor" /></button></div>
      <div className="mini-progress"><span>{formatTime(currentTime)}</span><input aria-label="Track progress" type="range" min="0" max={duration || 30} step="0.1" value={Math.min(currentTime, duration || 30)} style={{ '--range-progress': `${progress}%` } as React.CSSProperties} onChange={(event) => seek(Number(event.target.value))} /><span>{formatTime(duration || 30)}</span></div>
      <div className="mini-volume">{volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}<input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} /></div>
    </div>
  )
}

function AppContent() {
  const { currentTrack, isPlaying, currentTime, duration } = useAudio()
  const [records, setRecords] = useState<AlbumRecord[]>(initialRecords)
  const [query, setQuery] = useState('')
  const [artistFilter, setArtistFilter] = useState('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [isHydrating, setIsHydrating] = useState(true)
  const hydrated = useRef(false)
  const selected = records.find((record) => record.id === selectedId) ?? null

  useEffect(() => {
    if (hydrated.current) return
    hydrated.current = true
    void Promise.all(records.map((record) => hydrateAlbum(record)))
      .then((hydratedRecords) => setRecords(hydratedRecords))
      .finally(() => setIsHydrating(false))
  }, [records])

  useEffect(() => {
    const custom = records.filter((record) => !seedIds.has(record.id)).map(({ id, artist, album, accent }) => ({ id, artist, album, accent }))
    localStorage.setItem('needle-groove-custom', JSON.stringify(custom))
  }, [records])

  const artists = useMemo(() => ['All', ...Array.from(new Set(records.map((record) => record.artist)))], [records])
  const visibleRecords = useMemo(() => records.filter((record) => {
    const search = `${record.album} ${record.artist}`.toLowerCase()
    return (artistFilter === 'All' || record.artist === artistFilter) && search.includes(query.toLowerCase())
  }), [records, query, artistFilter])
  const trackCount = records.reduce((count, record) => count + record.tracks.length, 0)
  const previewMetric = isHydrating ? 'syncing' : trackCount.toString()
  const recentlyPlayed = currentTrack ? `Recently played · ${currentTrack.albumTitle}` : 'No plays yet · add a record anytime'
  const cueDropSeconds = 1.35
  const grooveProgress = currentTrack && duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0
  const trackingProgress = isPlaying && duration > cueDropSeconds
    ? Math.min(1, Math.max(0, (currentTime - cueDropSeconds) / (duration - cueDropSeconds)))
    : 0
  const tonearmAngle = 4 + trackingProgress * 5

  const addRecord = (seed: SeedRecord) => {
    setRecords((current) => [...current, { ...seed, tracks: [], loading: true }])
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Needle and Groove home"><span className="brand-mark"><Disc3 size={17} /></span><span>Needle <i>&</i> Groove</span></a>
        <nav><a href="#collection">Collection</a><a href="#about">About the archive</a></nav>
        <button className="header-add" onClick={() => setShowAdd(true)}><Plus size={16} /> Add record</button>
      </header>
      <main id="top">
        <section className="hero-section">
          <div className="hero-copy"><p className="eyebrow hero-kicker"><span className="eyebrow-dot" /> Personal listening room</p><h1>A little <em>groove</em> for every mood.</h1><p className="hero-description">A quiet digital shelf for the records that keep finding their way back to the turntable.</p><div className="hero-actions"><a className="primary-button" href="#collection">Browse the collection <span>↓</span></a><span className="hero-note">{records.length} records · {previewMetric} previews</span></div></div>
          <div className={`hero-orbit ${isPlaying ? 'is-playing' : ''}`} aria-hidden="true"><div className="orbit-ring orbit-ring-one" /><div className="orbit-ring orbit-ring-two" /><div className="hero-platter"><div className="platter-base" /><div className="platter-rim" /><div className="platter-mat" /><div className="hero-disc"><div className="hero-disc-label">NG</div><div className="hero-disc-hole" /></div></div><div className={`tonearm ${isPlaying && currentTime < cueDropSeconds ? 'is-dropping' : ''}`} style={{ '--tonearm-angle': `${tonearmAngle}deg` } as React.CSSProperties}><svg className="tonearm-svg" viewBox="0 0 210 250" role="presentation"><defs><linearGradient id="tonearmTubeGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#20201f" /><stop offset=".35" stopColor="#f1f1eb" /><stop offset=".62" stopColor="#777771" /><stop offset="1" stopColor="#292928" /></linearGradient><linearGradient id="tonearmHeadGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4b4b47" /><stop offset="1" stopColor="#171716" /></linearGradient></defs><g className="tonearm-svg-art"><rect x="159" y="-4" width="42" height="31" rx="5" fill="url(#tonearmHeadGrad)" stroke="#d2d2cc" strokeWidth="2" /><rect x="159" y="9" width="42" height="4" rx="2" fill="#d75945" opacity=".8" /><path d="M180 28 C165 68 178 112 145 151 C120 177 103 187 90 195" fill="none" stroke="url(#tonearmTubeGrad)" strokeWidth="11" strokeLinecap="round" /><path d="M178 30 C164 70 176 110 143 149 C118 174 101 185 89 194" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="2" strokeLinecap="round" /><g transform="translate(90 195) rotate(-8)"><rect x="-18" y="-2" width="40" height="29" rx="4" fill="url(#tonearmHeadGrad)" stroke="rgba(255,255,255,.18)" strokeWidth="1" /><path d="M22 7 L38 12 L36 17 L22 13 Z" fill="#d2d2cc" /><rect x="-11" y="4" width="20" height="8" rx="1.5" fill="#d75945" /><path d="M0 21 L0 38" stroke="#222" strokeWidth="2" strokeLinecap="round" /><circle cx="0" cy="41" r="3.5" fill="#f0c36b" stroke="#171716" strokeWidth="1" /></g><circle cx="180" cy="28" r="24" fill="url(#tonearmHeadGrad)" stroke="#d2d2cc" strokeWidth="4" /><circle cx="180" cy="28" r="14" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="1" /><circle cx="180" cy="28" r="4.5" fill="#d75945" /></g></svg><div className="tonearm-rest"><span /></div></div><span className="orbit-caption">SIDE A / 2025</span></div>
        </section>
        <section className="archive-pulse" aria-label="Collection overview">
          <div className="pulse-intro"><span className="pulse-live" /> <span>Archive pulse</span><small>{recentlyPlayed}</small></div>
          <div className="pulse-stat"><strong>{records.length.toString().padStart(2, '0')}</strong><span>records</span></div>
          <div className="pulse-stat"><strong>{Math.max(0, artists.length - 1).toString().padStart(2, '0')}</strong><span>artists</span></div>
          <div className="pulse-stat"><strong>{previewMetric}</strong><span>previews</span></div>
          <div className="pulse-side"><Disc3 size={15} /><span>Press play<br /><b>stay awhile</b></span></div>
        </section>
        <section className="collection-section" id="collection">
          <div className="section-heading"><div><p className="eyebrow">The archive</p><h2>Records in rotation</h2></div><div className="collection-count"><span>{visibleRecords.length.toString().padStart(2, '0')}</span><small>shown</small></div></div>
          <div className="toolbar"><div className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search album or artist" aria-label="Search album or artist" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}</div><div className="artist-filters"><SlidersHorizontal size={15} />{artists.map((artist) => <button className={artistFilter === artist ? 'is-active' : ''} key={artist} onClick={() => setArtistFilter(artist)}>{artist}</button>)}</div></div>
          {visibleRecords.length ? <div className="record-grid">{visibleRecords.map((record) => <RecordCard key={record.id} record={record} index={records.findIndex((item) => item.id === record.id)} onOpen={() => setSelectedId(record.id)} />)}</div> : <div className="no-results"><Disc3 size={28} /><h3>No records found</h3><p>Try a different artist or album title.</p>{(query || artistFilter !== 'All') && <button className="no-results-clear" onClick={() => { setQuery(''); setArtistFilter('All') }}>Clear search</button>}</div>}
        </section>
        <section className="about-strip" id="about"><div className="about-number">{records.length.toString().padStart(2, '0')}</div><div><p className="eyebrow">The listening room</p><h2>Good records deserve a little space.</h2></div><p>Artwork and preview metadata are fetched from the iTunes Search API. Your own additions stay in this browser, ready for the next needle drop.</p><Headphones className="about-icon" size={34} strokeWidth={1.1} /></section>
      </main>
      <footer className="site-footer"><span>Needle & Groove</span><span>Built for slow listening</span><span>© {new Date().getFullYear()}</span></footer>
      <AlbumDrawer record={selected} onClose={() => setSelectedId(null)} />
      {showAdd && <AddRecordModal onAdd={addRecord} onClose={() => setShowAdd(false)} />}
      <MiniPlayer />
    </div>
  )
}

export default function App() {
  return <AppContent />
}
