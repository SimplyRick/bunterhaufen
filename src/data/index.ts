import type { GameVersion, Raid, Streamer } from '../types'
import * as retail from './retail'
import * as forever from './forever'

// Alle Daten sind strikt nach Version getrennt.
export const DATA: Record<GameVersion, { streamers: Streamer[]; raids: Raid[] }> = {
  retail: { streamers: retail.streamers, raids: retail.raids },
  forever: { streamers: forever.streamers, raids: forever.raids },
}
