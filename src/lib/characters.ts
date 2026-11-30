import type { GameVersion } from '../types'

export interface CharacterInfo {
  name: string
  realm: string | null
  className: string
  level: number
}

/** Charakter über den Server nachschlagen; liefert Klasse, Level und offizielle Schreibweise */
export async function lookupCharacter(
  version: GameVersion,
  name: string,
  realm?: string,
): Promise<CharacterInfo> {
  const params = new URLSearchParams({ version, name })
  if (realm) params.set('realm', realm)

  const res = await fetch(`./api/character?${params}`)
  const json = (await res.json().catch(() => ({}))) as CharacterInfo & { error?: string }
  if (!res.ok) throw new Error(json.error ?? `Fehler ${res.status}`)
  return json
}
