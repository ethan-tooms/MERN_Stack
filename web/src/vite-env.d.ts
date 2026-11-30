/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_USE_MOCK?: string
  /** Full raster tile URL template for the course maps, key included. Optional: OpenStreetMap otherwise. */
  readonly VITE_MAP_TILE_URL?: string
}
