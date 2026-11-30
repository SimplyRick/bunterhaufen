import type { EventType, GameVersion, Role, WowClass } from '../types'

// Klassenfarben sind die öffentlichen Blizzard-Standardwerte (identisch zu ElvUI/TukUI).
export const CLASS_COLORS: Record<WowClass, string> = {
  Warrior: '#C79C6E',
  Paladin: '#F58CBA',
  Hunter: '#ABD473',
  Rogue: '#FFF569',
  Priest: '#FFFFFF',
  'Death Knight': '#C41F3B',
  Shaman: '#0070DE',
  Mage: '#69CCF0',
  Warlock: '#9482C9',
  Monk: '#00FF96',
  Druid: '#FF7D0A',
  'Demon Hunter': '#A330C9',
  Evoker: '#33937F',
}

export const CLASS_NAMES = Object.keys(CLASS_COLORS) as WowClass[]

export const ROLES: Role[] = ['tank', 'healer', 'dps']

export const ROLE_LABELS: Record<Role, string> = {
  tank: 'Tank',
  healer: 'Heiler',
  dps: 'DD',
}

export const EVENT_TYPES: EventType[] = ['raid', 'dungeon', 'custom']

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  raid: 'Raid',
  dungeon: 'Dungeon',
  custom: 'Custom',
}

/**
 * Auswahl je Version und Event-Typ. `null` = freies Textfeld.
 * Forever-Dungeons: nur Normal (kein Heroisch).
 */
export const DIFFICULTY_OPTIONS: Record<GameVersion, Record<EventType, string[] | null>> = {
  retail: {
    raid: ['Normal', 'Heroisch', 'Mythisch'],
    dungeon: ['Normal', 'Heroisch', 'Mythisch', 'Mythisch+'],
    custom: null,
  },
  forever: {
    raid: ['10er', '20er', '40er'],
    dungeon: ['Normal'],
    custom: null,
  },
}

// Klassen-Icons: Standard-WoW-Klassenicons über die Wowhead-CDN (werden zur Laufzeit geladen,
// nicht ins Repo kopiert). Die Icons sind Blizzard-Grafiken, daher nur für die private Gildenseite gedacht.
const CLASS_ICON_SLUGS: Record<WowClass, string> = {
  Warrior: 'warrior',
  Paladin: 'paladin',
  Hunter: 'hunter',
  Rogue: 'rogue',
  Priest: 'priest',
  'Death Knight': 'deathknight',
  Shaman: 'shaman',
  Mage: 'mage',
  Warlock: 'warlock',
  Monk: 'monk',
  Druid: 'druid',
  'Demon Hunter': 'demonhunter',
  Evoker: 'evoker',
}

export function classIconUrl(className: string): string | null {
  const slug = CLASS_ICON_SLUGS[className as WowClass]
  return slug ? `https://wow.zamimg.com/images/wow/icons/large/classicon_${slug}.jpg` : null
}
