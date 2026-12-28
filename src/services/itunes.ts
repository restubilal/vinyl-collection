import type { AlbumRecord, Track } from '../types'

type SearchResult = {
  collectionId?: number
  collectionName?: string
  artistName?: string
  artworkUrl100?: string
  releaseDate?: string
  primaryGenreName?: string
}

type SearchResponse = { resultCount: number; results: SearchResult[] }

type LookupResult = {
  wrapperType?: string
  kind?: string
  trackId?: number
  trackName?: string
  artistName?: string
  previewUrl?: string
  trackTimeMillis?: number
  trackNumber?: number
  artworkUrl100?: string
}

type LookupResponse = { resultCount: number; results: LookupResult[] }

const ITUNES_BASE = 'https://itunes.apple.com'

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error('iTunes request failed')
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeout)
  }
}

function highResArtwork(url?: string) {
  return url?.replace(/\d+x\d+bb/, '600x600bb') ?? ''
}

function normalize(value?: string) {
  return value?.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() ?? ''
}

export async function hydrateAlbum(seed: AlbumRecord): Promise<AlbumRecord> {
  try {
    let result: SearchResult | undefined
    let collectionId = seed.collectionId
    if (!collectionId) {
      const query = encodeURIComponent(`${seed.artist} ${seed.album}`)
      const search = await fetchJson<SearchResponse>(`${ITUNES_BASE}/search?term=${query}&entity=album&limit=10`)
      const artistNeedle = normalize(seed.artist)
      const albumNeedle = normalize(seed.album)
      result = search.results.find((item) => normalize(item.artistName) === artistNeedle && normalize(item.collectionName) === albumNeedle)
        ?? search.results.find((item) => normalize(item.artistName) === artistNeedle && normalize(item.collectionName).includes(albumNeedle))
        ?? search.results.find((item) => normalize(item.artistName) === artistNeedle && albumNeedle.includes(normalize(item.collectionName)))
      collectionId = result?.collectionId
    }
    if (!collectionId) return { ...seed, tracks: [], notFound: true, loading: false }

    const lookup = await fetchJson<LookupResponse>(`${ITUNES_BASE}/lookup?id=${collectionId}&entity=song`)
    const artworkSource = result?.artworkUrl100 || lookup.results.find((item) => item.artworkUrl100)?.artworkUrl100
    const tracks: Track[] = lookup.results
      .filter((item) => item.wrapperType === 'track' && item.kind === 'song' && item.previewUrl && item.trackId)
      .map((item) => ({
        id: String(item.trackId),
        name: item.trackName ?? 'Untitled track',
        artistName: item.artistName ?? seed.artist,
        previewUrl: item.previewUrl as string,
        durationMs: item.trackTimeMillis,
        trackNumber: item.trackNumber,
        artworkUrl: highResArtwork(item.artworkUrl100 || result?.artworkUrl100 || artworkSource),
        albumTitle: result?.collectionName ?? seed.album,
        recordId: seed.id,
      }))

    return {
      ...seed,
      artworkUrl: highResArtwork(artworkSource),
      collectionId,
      releaseDate: result?.releaseDate,
      genre: result?.primaryGenreName ?? seed.genre,
      tracks,
      loading: false,
      notFound: false,
    }
  } catch {
    return { ...seed, tracks: [], loading: false, notFound: true }
  }
}
