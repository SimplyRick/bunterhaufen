import type { GameVersion, VersionConfig } from '../types'

export const VERSIONS: Record<GameVersion, VersionConfig> = {
  retail: {
    id: 'retail',
    label: 'Retail',
    guildName: 'Bunter Haufen',
    guildUrl: 'https://worldofwarcraft.blizzard.com/de-de/worldsoul/eu/armory/guild/madmortem/bunter-haufen',
    armoryBase: 'https://worldofwarcraft.blizzard.com/de-de/worldsoul/eu/armory',
    hasRealms: true,
    // Gold + Blau: angelehnt an das Retail-Logo
    accent: '#F2B134',
    accentSecondary: '#3B9AE6',
  },
  forever: {
    id: 'forever',
    label: 'Forever',
    guildName: 'Bunter Haufen',
    guildUrl: 'https://worldofwarcraft.blizzard.com/de-de/forever/eu/armory/guild/bunter-haufen',
    armoryBase: 'https://worldofwarcraft.blizzard.com/de-de/forever/eu/armory',
    hasRealms: false,
    // Bronze + Glut: angelehnt an das Forever-Logo
    accent: '#E08A2E',
    accentSecondary: '#8C5A2B',
  },
}

export const VERSION_IDS = Object.keys(VERSIONS) as GameVersion[]
