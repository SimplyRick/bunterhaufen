import type { GameVersion, Raid } from '../types'
import * as retail from './retail'
import * as forever from './forever'

// Alle Daten sind strikt nach Version getrennt.
// Streamer kommen vom Server (data/streamers.json), nicht aus dieser Datei.
export const DATA: Record<GameVersion, { raids: Raid[] }> = {
  retail: { raids: retail.raids },
  forever: { raids: forever.raids },
}
