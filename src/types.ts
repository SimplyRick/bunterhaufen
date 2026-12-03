export type GameVersion = 'retail' | 'forever'

export type Role = 'tank' | 'healer' | 'dps'

export type WowClass =
  | 'Warrior'
  | 'Paladin'
  | 'Hunter'
  | 'Rogue'
  | 'Priest'
  | 'Death Knight'
  | 'Shaman'
  | 'Mage'
  | 'Warlock'
  | 'Monk'
  | 'Druid'
  | 'Demon Hunter'
  | 'Evoker'

export interface VersionConfig {
  id: GameVersion
  /** Anzeigename, z. B. "Retail" → "WoW: Retail" */
  label: string
  guildName: string
  guildUrl: string
  /** Basis-URL der Armory für diese Version, z. B. für Charakter-Links */
  armoryBase: string
  /** Hat die Version Realms (Retail ja, Forever nein) */
  hasRealms: boolean
  /** Hauptakzent (Logo, aktive Tabs, Buttons) */
  accent: string
  /** Zweitakzent (Verlauf im Logo, Hover) */
  accentSecondary: string
}

export interface Character {
  name: string
  /** Nur bei Versionen mit Realms (Retail); Forever ist realmlos */
  realm?: string
  className: WowClass
}

export type EventType = 'raid' | 'dungeon' | 'custom'

/** Anmeldung eines Spielers auf der Warteliste, mit Haupt- und optionaler Alternativrolle */
export interface Signup {
  id: string
  character: Character
  main: Role
  alt: Role | null
  createdAt: string
}

export interface Raid {
  id: string
  type: EventType
  title: string
  /** Lokales Datum/Uhrzeit im Format YYYY-MM-DDTHH:mm */
  start: string
  /** Schwierigkeit bzw. Gruppengröße, bei Custom frei */
  difficulty: string
  slots: Record<Role, Character[]>
  signups: Signup[]
}

export interface PollOption {
  id: string
  text: string
}

export interface PollQuestion {
  id: string
  text: string
  /** true = mehrere Antworten erlaubt, false = genau eine */
  multiple: boolean
  options: PollOption[]
}

export interface PollResponse {
  id: string
  character: Character
  /** Frage-ID → gewählte Options-IDs */
  answers: Record<string, string[]>
  createdAt: string
  updatedAt: string
}

export interface Poll {
  id: string
  title: string
  description: string
  /** Beendet: keine Antworten und Änderungen mehr möglich */
  closed: boolean
  createdAt: string
  questions: PollQuestion[]
  responses: PollResponse[]
}

/** Streamer wie vom Server ausgeliefert (Daten von Twitch, siehe server/roster.mjs) */
export interface Streamer {
  id: string
  /** Twitch-Login (kleingeschrieben) */
  login: string
  displayName: string
  /** Direkter Link zum Kanal */
  url: string
  profileImageUrl: string | null
  /** Bio aus dem Twitch-Profil */
  bio: string
  /** true = live, false = offline, null = Twitch nicht konfiguriert */
  live: boolean | null
}

export interface StreamerList {
  configured: boolean
  streamers: Streamer[]
}
