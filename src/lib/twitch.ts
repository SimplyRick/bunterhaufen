const CLIENT_ID = import.meta.env.VITE_TWITCH_CLIENT_ID as string | undefined
const TOKEN = import.meta.env.VITE_TWITCH_TOKEN as string | undefined

/** Live-Check ist nur aktiv, wenn Client-ID und Token gesetzt sind (siehe .env.example). */
export const liveCheckEnabled = Boolean(CLIENT_ID && TOKEN)

/** Gibt die (kleingeschriebenen) Logins zurück, die gerade live sind. */
export async function fetchLive(logins: string[]): Promise<Set<string>> {
  if (!liveCheckEnabled || logins.length === 0) return new Set()

  const query = logins.map((login) => `user_login=${encodeURIComponent(login)}`).join('&')
  const res = await fetch(`https://api.twitch.tv/helix/streams?first=100&${query}`, {
    headers: {
      'Client-Id': CLIENT_ID!,
      Authorization: `Bearer ${TOKEN}`,
    },
  })
  if (!res.ok) throw new Error(`Twitch API antwortet mit ${res.status}`)

  const json = (await res.json()) as { data: { user_login: string }[] }
  return new Set(json.data.map((s) => s.user_login.toLowerCase()))
}
