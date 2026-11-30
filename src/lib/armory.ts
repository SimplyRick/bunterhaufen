import type { Character, VersionConfig } from '../types'

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

/** Realm-Name in den Armory-Slug umwandeln: "Hyjal's Erbe" → "hyjals-erbe" */
export function slugifyRealm(realm: string): string {
  return realm
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/\s+/g, '-')
}

/**
 * Eingabe eines Charakters parsen.
 * - Versionen mit Realms: "Name-Realm", z. B. "thrall-blackrock"
 * - Realmlose Versionen (Forever): nur der Name, z. B. "Ayu Oli"
 */
export function parseCharacterInput(
  input: string,
  hasRealms: boolean,
): { name: string; realm?: string } | null {
  const trimmed = input.trim()
  if (!hasRealms) {
    if (!/^\p{L}+(\s+\p{L}+)*$/u.test(trimmed)) return null
    return { name: trimmed.split(/\s+/).map(capitalize).join(' ') }
  }
  const match = trimmed.match(/^(\p{L}+)\s*-\s*(.+)$/u)
  if (!match) return null
  return { name: capitalize(match[1]), realm: match[2].trim() }
}

/**
 * Armory-Link eines Charakters.
 * - Forever (realmlos): /character/{vorname-nachname}, bestätigt durch Beispiel-Link.
 * - Retail: /character/{realm}/{name}. Dieses Schema ist nicht offiziell dokumentiert
 *   und wurde aus dem Gilden-Link abgeleitet – bitte einmal im Browser prüfen.
 */
export function characterUrl(version: VersionConfig, c: Pick<Character, 'name' | 'realm'>): string | null {
  if (!version.hasRealms) {
    return `${version.armoryBase}/character/${slugifyRealm(c.name)}`
  }
  if (!c.realm) return null
  return `${version.armoryBase}/character/${slugifyRealm(c.realm)}/${encodeURIComponent(c.name.toLowerCase())}`
}
