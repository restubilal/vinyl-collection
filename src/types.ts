export type SeedRecord = {
  id: string
  artist: string
  album: string
  accent: string
  genre?: string
  releaseYear?: string
  pressing?: string
  vinylColor?: string
  collectionId?: number
}

export type Track = {
  id: string
  name: string
  artistName: string
  previewUrl: string
  durationMs?: number
  trackNumber?: number
  artworkUrl: string
  albumTitle: string
  recordId: string
}

export type AlbumRecord = SeedRecord & {
  artworkUrl?: string
  collectionId?: number
  releaseDate?: string
  genre?: string
  tracks: Track[]
  loading?: boolean
  notFound?: boolean
}
