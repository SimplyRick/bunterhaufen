import { reactive } from 'vue'
import type { EventType, GameVersion, Raid, Role } from '../types'

// ---------- Admin-Sitzung ----------
const TOKEN_KEY = 'bunterhaufen-admin-token'

export const ui = reactive({ admin: false })

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function writeToken(value: string | null) {
  try {
    if (value) localStorage.setItem(TOKEN_KEY, value)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Speicher gesperrt → Sitzung gilt nur bis zum Neuladen
  }
}

/** Token nach erfolgreicher Passwort-Eingabe übernehmen */
export function startAdminSession(token: string) {
  writeToken(token)
  ui.admin = true
}

/** Beim Start prüfen, ob ein gespeichertes Token noch gültig ist */
export async function initAdmin() {
  if (!readToken()) return
  try {
    await api('/admin/check')
    ui.admin = true
  } catch {
    writeToken(null)
    ui.admin = false
  }
}

export async function endAdminSession() {
  try {
    await api('/admin/logout', { method: 'POST' })
  } catch {
    // Auch ohne Server-Antwort lokal abmelden
  }
  writeToken(null)
  ui.admin = false
}

// ---------- API ----------
export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  const t = readToken()
  if (t) headers.set('Authorization', `Bearer ${t}`)

  const res = await fetch(`./api${path}`, { ...init, headers })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && ui.admin) {
      // Sitzung abgelaufen → Admin-Modus beenden
      writeToken(null)
      ui.admin = false
    }
    throw new Error((json as { error?: string }).error ?? `Fehler ${res.status}`)
  }
  return json as T
}

// ---------- Events (vom Server geladen, gemeinsam für alle) ----------
export const events = reactive<Record<GameVersion, Raid[]>>({ retail: [], forever: [] })
export const loaded = reactive<Record<GameVersion, boolean>>({ retail: false, forever: false })

function replaceRaid(version: GameVersion, raid: Raid) {
  const list = events[version]
  const i = list.findIndex((r) => r.id === raid.id)
  if (i >= 0) list[i] = raid
  else list.push(raid)
}

export async function loadEvents(version: GameVersion) {
  const list = await api<Raid[]>(`/events?version=${version}`)
  events[version].splice(0, events[version].length, ...list)
  loaded[version] = true
}

export async function createEvent(
  version: GameVersion,
  input: { type: EventType; title: string; start: string; difficulty: string },
): Promise<Raid> {
  const raid = await api<Raid>(`/events?version=${version}`, { method: 'POST', body: JSON.stringify(input) })
  replaceRaid(version, raid)
  return raid
}

/** Ganzes Event speichern; der Server antwortet mit dem gespeicherten Stand */
export async function saveEvent(version: GameVersion, raid: Raid): Promise<Raid> {
  const saved = await api<Raid>(`/events/${raid.id}?version=${version}`, {
    method: 'PUT',
    body: JSON.stringify(raid),
  })
  replaceRaid(version, saved)
  return saved
}

export async function deleteEvent(version: GameVersion, raidId: string) {
  await api(`/events/${raidId}?version=${version}`, { method: 'DELETE' })
  const list = events[version]
  events[version].splice(0, list.length, ...list.filter((r) => r.id !== raidId))
}

/** Öffentliche Anmeldung auf die Warteliste */
export async function signUp(
  version: GameVersion,
  raidId: string,
  input: { name: string; main: Role; alt: Role | null },
): Promise<Raid> {
  const raid = await api<Raid>(`/events/${raidId}/signups?version=${version}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  replaceRaid(version, raid)
  return raid
}
