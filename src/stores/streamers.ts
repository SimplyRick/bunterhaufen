import type { GameVersion, StreamerList } from '../types'
import { api } from './raids'

// ---------- Streamer (Liste kommt vom Server, Live-Status und Profil von Twitch) ----------

/** Streamer der Version laden inkl. Live-Status */
export function loadStreamers(version: GameVersion): Promise<StreamerList> {
  return api<StreamerList>(`/streamers?version=${version}`)
}

/** Streamer per Twitch-Name oder Link hinzufügen (Admin) */
export function addStreamer(version: GameVersion, login: string): Promise<unknown> {
  return api(`/streamers?version=${version}`, { method: 'POST', body: JSON.stringify({ login }) })
}

/** Streamer entfernen (Admin) */
export function removeStreamer(version: GameVersion, id: string): Promise<unknown> {
  return api(`/streamers/${id}?version=${version}`, { method: 'DELETE' })
}
