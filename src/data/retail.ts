import type { Raid, Streamer } from '../types'

// Streamer der Gilde (Retail). Beispiel:
// {
//   name: 'Max Mustermann',
//   bio: 'Mythic+ und Raid-Content, jeden Dienstag & Donnerstag.',
//   platform: 'twitch',
//   url: 'https://twitch.tv/maxmustermann',
//   twitchLogin: 'maxmustermann',
// },
export const streamers: Streamer[] = []

// Geplante Raids als Seed. Neue Raids werden im Admin-Modus direkt im Browser angelegt.
export const raids: Raid[] = []
