// Kleiner Server:
// - Blizzard-API-Proxy (Roster, Wappen, Charakter-Lookup), Zugangsdaten bleiben hier
// - Admin-Anmeldung über ADMIN_PASSWORD, danach ein Sitzungs-Token
// - Events und Anmeldungen in data/events.json (gemeinsam für alle Besucher)
// - Streamer-Liste in data/streamers.json, Profil und Live-Status über die Twitch-API
// - Ausliefern der gebauten Vue-App aus dist/
// Start: node server/roster.mjs  (Port 8787, überschreibbar mit PORT)
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
// DATA_FILE überschreibbar, damit die Daten auf einem persistenten Volume liegen (z. B. Railway)
const DATA_FILE = process.env.DATA_FILE || join(ROOT, 'data', 'events.json')
const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST || '0.0.0.0' // Railway/Container braucht 0.0.0.0, nicht 127.0.0.1

try {
  process.loadEnvFile(join(ROOT, '.env'))
} catch {
  // keine .env vorhanden → Umgebungsvariablen aus der Shell verwenden
}

const CLIENT_ID = process.env.BLIZZARD_CLIENT_ID
const CLIENT_SECRET = process.env.BLIZZARD_CLIENT_SECRET

// Gilden-Konfiguration je Version.
// Retail: Gilde liegt auf Realm "madmortem". Forever ist realmlos (laut öffentlicher Doku/Community,
// nicht offiziell dokumentiert) und nutzt eigene Namespaces.
const GUILDS = {
  retail: {
    api: 'https://eu.api.blizzard.com',
    profileNs: 'profile-eu',
    staticNs: 'static-eu',
    guildPath: '/data/wow/guild/madmortem/bunter-haufen',
    realms: true,
  },
  forever: {
    api: 'https://eu.api.blizzard.com',
    profileNs: 'profile-forever-eu',
    staticNs: 'static-forever-eu',
    guildPath: '/data/wow/guild/bunter-haufen',
    realms: false,
  },
}

const ROLES = ['tank', 'healer', 'dps']
const EVENT_TYPES = ['raid', 'dungeon', 'custom']

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

// ---------- Klassennamen (Blizzard liefert nur die ID) ----------
const classNameCache = new Map()

async function getClassNames(version, token) {
  if (classNameCache.has(version)) return classNameCache.get(version)
  const g = GUILDS[version]
  const url = `${g.api}/data/wow/playable-class/index?namespace=${g.staticNs}&locale=en_US`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`Klassen-Index antwortet mit ${res.status}`)
  const json = await res.json()
  const map = new Map((json.classes ?? []).map((c) => [c.id, c.name]))
  classNameCache.set(version, map)
  return map
}

// ---------- OAuth Token (Client Credentials) ----------
let token = null
let tokenExpires = 0

async function getToken() {
  if (token && Date.now() < tokenExpires - 60_000) return token
  if (!CLIENT_ID || !CLIENT_SECRET) throw new Error('BLIZZARD_CLIENT_ID / BLIZZARD_CLIENT_SECRET fehlen')

  const res = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) throw new Error(`Token-Anfrage fehlgeschlagen (${res.status})`)

  const json = await res.json()
  token = json.access_token
  tokenExpires = Date.now() + json.expires_in * 1000
  return token
}

// ---------- Roster mit Cache ----------
const CACHE_MS = 60 * 60 * 1000
const cache = new Map()

async function fetchRoster(version) {
  const g = GUILDS[version]
  const token = await getToken()
  const url = `${g.api}${g.guildPath}/roster?namespace=${g.profileNs}&locale=en_US`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`Blizzard API antwortet mit ${res.status} (${g.guildPath}/roster)`)

  const classNames = await getClassNames(version, token)
  const json = await res.json()
  return (json.members ?? []).map((m) => ({
    name: [m.character.name, m.character.surname].filter(Boolean).join(' '),
    realm: m.character.realm?.slug ?? null,
    level: m.character.level,
    className: classNames.get(m.character.playable_class?.id) ?? 'Unbekannt',
    rank: m.rank,
  }))
}

async function getRoster(version) {
  const hit = cache.get(version)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit
  const members = await fetchRoster(version)
  const entry = { at: Date.now(), members }
  cache.set(version, entry)
  return entry
}

// ---------- Charakter-Lookup (Klasse aus dem Namen) ----------
const CHAR_MS = 60 * 60 * 1000
const charCache = new Map()

const slugOf = (s) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/\s+/g, '-')

async function lookupCharacter(version, name, realm) {
  const g = GUILDS[version]
  if (!g) throw httpError(400, 'Unbekannte Version')

  // Retail: /profile/wow/character/{realm}/{name}; Forever (realmlos): /profile/wow/character/{vorname-nachname}
  const path = realm
    ? `/profile/wow/character/${slugOf(realm)}/${encodeURIComponent(name.trim().toLowerCase())}`
    : `/profile/wow/character/${slugOf(name)}`
  const key = `${version}:${path}`
  const hit = charCache.get(key)
  if (hit && Date.now() - hit.at < CHAR_MS) return hit.data

  const res = await fetch(`${g.api}${path}?namespace=${g.profileNs}&locale=en_US`, {
    headers: { Authorization: `Bearer ${await getToken()}` },
  })
  if (res.status === 404) {
    // Forever: Charaktere sind erst ab Level 10 und nach einem Logout sichtbar
    throw httpError(404, 'Charakter nicht gefunden')
  }
  if (!res.ok) throw httpError(502, `Blizzard API antwortet mit ${res.status}`)

  const j = await res.json()
  const data = {
    name: j.name,
    realm: j.realm?.slug ?? null,
    className: j.character_class?.name ?? 'Unbekannt',
    level: j.level,
  }
  charCache.set(key, { at: Date.now(), data })
  return data
}

// ---------- Gildenwappen (Tabard / Crest) ----------
const CREST_MS = 24 * 60 * 60 * 1000
const crestCache = new Map()

async function getCrest(version) {
  const hit = crestCache.get(version)
  if (hit && Date.now() - hit.at < CREST_MS) return hit.data

  const g = GUILDS[version]
  if (!g) throw httpError(400, `Unbekannte Version: ${version}`)
  const headers = { Authorization: `Bearer ${await getToken()}` }

  const guildRes = await fetch(`${g.api}${g.guildPath}?namespace=${g.profileNs}&locale=en_US`, { headers })
  if (!guildRes.ok) throw new Error(`Gildendaten antworten mit ${guildRes.status}`)
  const { crest } = await guildRes.json()
  if (!crest) throw new Error('Gilde hat kein Wappen')

  // Die Media-Endpunkte liefern die URL des PNGs (Graustufen mit Alpha, wird im Frontend eingefärbt).
  // Das PNG laden wir selbst und geben es als Data-URL aus, weil der Browser Masken von
  // fremden Domains ohne CORS-Header nicht verwendet.
  const imageAsDataUrl = async (href) => {
    const meta = await fetch(href, { headers })
    if (!meta.ok) throw new Error(`Wappen-Teil antwortet mit ${meta.status}`)
    const src = (await meta.json()).assets?.find((a) => a.key === 'image')?.value
    if (!src) throw new Error('Wappen-Bild fehlt')
    const img = await fetch(src)
    if (!img.ok) throw new Error(`Wappen-Bild antwortet mit ${img.status}`)
    const type = img.headers.get('content-type') ?? 'image/png'
    return `data:${type};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}`
  }

  const data = {
    emblem: { url: await imageAsDataUrl(crest.emblem.media.key.href), color: crest.emblem.color.rgba },
    border: { url: await imageAsDataUrl(crest.border.media.key.href), color: crest.border.color.rgba },
    background: { color: crest.background.color.rgba },
  }
  crestCache.set(version, { at: Date.now(), data })
  return data
}

// ---------- Admin-Anmeldung ----------
// Das Passwort kommt aus ADMIN_PASSWORD (.env) und verlässt den Server nie.
function checkAdminPassword(input) {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) return false
  // Hash-Vergleich, damit die Länge nicht verraten wird und der Vergleich konstant läuft
  const a = createHash('sha256').update(String(input)).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

const SESSION_MS = 12 * 60 * 60 * 1000
const sessions = new Map() // Token → Ablaufzeit

function newSession() {
  const t = randomBytes(32).toString('hex')
  sessions.set(t, Date.now() + SESSION_MS)
  return t
}

function bearerToken(req) {
  const auth = req.headers.authorization ?? ''
  return auth.startsWith('Bearer ') ? auth.slice(7) : ''
}

function isAdminRequest(req) {
  const t = bearerToken(req)
  const expires = sessions.get(t)
  if (!expires) return false
  if (Date.now() > expires) {
    sessions.delete(t)
    return false
  }
  return true
}

function requireAdmin(req) {
  if (!isAdminRequest(req)) throw httpError(401, 'Admin-Anmeldung erforderlich')
}

// ---------- Events & Anmeldungen (data/events.json) ----------
let storeCache = null
let writeQueue = Promise.resolve()

async function readStore() {
  if (!storeCache) {
    try {
      storeCache = JSON.parse(await readFile(DATA_FILE, 'utf8'))
    } catch {
      storeCache = {}
    }
    for (const v of Object.keys(GUILDS)) storeCache[v] ??= []
  }
  return storeCache
}

// Schreibvorgänge nacheinander ausführen, damit sich Dateien nicht überschreiben
function writeStore() {
  const job = writeQueue.then(async () => {
    await mkdir(dirname(DATA_FILE), { recursive: true })
    await writeFile(DATA_FILE, JSON.stringify(storeCache, null, 2))
  })
  writeQueue = job.catch(() => {})
  return job
}

// ---------- Umfragen (data/polls.json, je Version getrennt) ----------
const POLLS_FILE = join(ROOT, 'data', 'polls.json')
let pollCache = null

async function readPolls() {
  if (!pollCache) {
    try {
      pollCache = JSON.parse(await readFile(POLLS_FILE, 'utf8'))
    } catch {
      pollCache = {}
    }
    for (const v of Object.keys(GUILDS)) pollCache[v] ??= []
  }
  return pollCache
}

function writePolls() {
  const job = writeQueue.then(async () => {
    await mkdir(dirname(POLLS_FILE), { recursive: true })
    await writeFile(POLLS_FILE, JSON.stringify(pollCache, null, 2))
  })
  writeQueue = job.catch(() => {})
  return job
}

// Neue Umfrage prüfen; IDs vergibt immer der Server
function cleanPoll(p) {
  if (typeof p.title !== 'string' || !p.title.trim()) throw httpError(400, 'Titel fehlt')
  if (!Array.isArray(p.questions) || p.questions.length === 0) throw httpError(400, 'Mindestens eine Frage nötig')
  const questions = p.questions.map((q) => {
    if (typeof q?.text !== 'string' || !q.text.trim()) throw httpError(400, 'Fragetext fehlt')
    const options = Array.isArray(q.options) ? q.options : []
    if (options.length < 2) throw httpError(400, 'Jede Frage braucht mindestens zwei Antwortoptionen')
    return {
      id: randomUUID(),
      text: q.text.trim().slice(0, 200),
      multiple: q.multiple === true,
      options: options.map((o) => {
        if (typeof o !== 'string' || !o.trim()) throw httpError(400, 'Antwortoption ohne Text')
        return { id: randomUUID(), text: o.trim().slice(0, 100) }
      }),
    }
  })
  return {
    id: randomUUID(),
    title: p.title.trim().slice(0, 100),
    description: String(p.description ?? '').trim().slice(0, 500),
    closed: false,
    createdAt: new Date().toISOString(),
    questions,
    responses: [],
  }
}

// Antworten prüfen: jede Frage beantwortet, nur gültige Optionen, bei Einfachauswahl höchstens eine
function cleanAnswers(poll, raw) {
  const answers = {}
  for (const q of poll.questions) {
    const picked = Array.isArray(raw?.[q.id]) ? [...new Set(raw[q.id].map(String))] : []
    if (picked.length === 0) throw httpError(400, `Bitte beantworte: ${q.text}`)
    if (!q.multiple && picked.length > 1) throw httpError(400, `Bei „${q.text}“ ist nur eine Antwort erlaubt`)
    if (picked.some((id) => !q.options.some((o) => o.id === id))) throw httpError(400, 'Ungültige Antwort')
    answers[q.id] = picked
  }
  return answers
}

function findPoll(store, version, id) {
  const poll = store[version].find((p) => p.id === id)
  if (!poll) throw httpError(404, 'Umfrage nicht gefunden')
  return poll
}

function versionParam(url) {
  const v = url.searchParams.get('version') ?? ''
  if (!GUILDS[v]) throw httpError(400, 'Unbekannte Version')
  return v
}

function cleanCharacter(c) {
  if (!c || typeof c.name !== 'string' || !c.name.trim()) throw httpError(400, 'Charakter ungültig')
  return {
    name: c.name.trim().slice(0, 60),
    ...(typeof c.realm === 'string' && c.realm.trim() ? { realm: c.realm.trim().slice(0, 60) } : {}),
    className: String(c.className ?? 'Unbekannt').slice(0, 30),
  }
}

// Eingehende Event-Daten prüfen und auf bekannte Felder reduzieren
function cleanRaid(r) {
  if (typeof r.title !== 'string' || !r.title.trim()) throw httpError(400, 'Titel fehlt')
  if (!EVENT_TYPES.includes(r.type)) throw httpError(400, 'Event-Typ ungültig')
  const list = (x) => (Array.isArray(x) ? x : [])
  return {
    id: String(r.id),
    type: r.type,
    title: r.title.trim().slice(0, 100),
    start: String(r.start ?? '').slice(0, 20),
    difficulty: String(r.difficulty ?? '').slice(0, 40),
    slots: {
      tank: list(r.slots?.tank).map(cleanCharacter),
      healer: list(r.slots?.healer).map(cleanCharacter),
      dps: list(r.slots?.dps).map(cleanCharacter),
    },
    signups: list(r.signups).map((s) => {
      if (!ROLES.includes(s.main)) throw httpError(400, 'Hauptrolle ungültig')
      return {
        id: String(s.id),
        character: cleanCharacter(s.character),
        main: s.main,
        alt: ROLES.includes(s.alt) && s.alt !== s.main ? s.alt : null,
        createdAt: String(s.createdAt ?? new Date().toISOString()),
      }
    }),
  }
}

function findRaid(store, version, id) {
  const raid = store[version].find((r) => r.id === id)
  if (!raid) throw httpError(404, 'Event nicht gefunden')
  return raid
}

const normKey = (c) => `${c.name.toLowerCase()}|${(c.realm ?? '').toLowerCase()}`

// Name aus der Anmeldung lesen: Retail "Name-Realm", Forever nur der Name
function parseSignupName(version, input) {
  const trimmed = String(input ?? '').trim()
  if (GUILDS[version].realms) {
    const m = trimmed.match(/^(\p{L}+)\s*-\s*(.+)$/u)
    if (!m) throw httpError(400, 'Format: Name-Realm, z. B. Thrall-Blackrock')
    return { name: m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(), realm: m[2].trim() }
  }
  if (!/^\p{L}+(\s+\p{L}+)*$/u.test(trimmed)) throw httpError(400, 'Nur den Namen eingeben, z. B. Ayu Oli')
  return { name: trimmed.split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') }
}

// ---------- Twitch (Streamer) ----------
// Zugangsdaten bleiben auf dem Server (App-Token per Client Credentials).
const TWITCH_ID = process.env.TWITCH_CLIENT_ID
const TWITCH_SECRET = process.env.TWITCH_CLIENT_SECRET
const twitchConfigured = () => Boolean(TWITCH_ID && TWITCH_SECRET)

let twitchToken = null
let twitchTokenExpires = 0

async function getTwitchToken() {
  if (twitchToken && Date.now() < twitchTokenExpires - 60_000) return twitchToken
  if (!twitchConfigured()) throw httpError(503, 'Twitch-Zugang fehlt (TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET in .env)')

  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: TWITCH_ID,
      client_secret: TWITCH_SECRET,
      grant_type: 'client_credentials',
    }),
  })
  if (!res.ok) throw httpError(502, `Twitch-Token-Anfrage fehlgeschlagen (${res.status})`)

  const json = await res.json()
  twitchToken = json.access_token
  twitchTokenExpires = Date.now() + json.expires_in * 1000
  return twitchToken
}

async function twitchGet(path) {
  const res = await fetch(`https://api.twitch.tv/helix${path}`, {
    headers: { 'Client-Id': TWITCH_ID, Authorization: `Bearer ${await getTwitchToken()}` },
  })
  if (!res.ok) throw httpError(502, `Twitch API antwortet mit ${res.status}`)
  return res.json()
}

// ---------- Streamer (data/streamers.json, je Version getrennt) ----------
const STREAMERS_FILE = join(ROOT, 'data', 'streamers.json')
let streamerCache = null

async function readStreamers() {
  if (!streamerCache) {
    try {
      streamerCache = JSON.parse(await readFile(STREAMERS_FILE, 'utf8'))
    } catch {
      streamerCache = {}
    }
    for (const v of Object.keys(GUILDS)) streamerCache[v] ??= []
  }
  return streamerCache
}

function writeStreamers() {
  const job = writeQueue.then(async () => {
    await mkdir(dirname(STREAMERS_FILE), { recursive: true })
    await writeFile(STREAMERS_FILE, JSON.stringify(streamerCache, null, 2))
  })
  writeQueue = job.catch(() => {})
  return job
}

// Akzeptiert "name", "@name", "twitch.tv/name" oder eine volle URL
function parseTwitchLogin(input) {
  const s = String(input ?? '')
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?twitch\.tv\//i, '')
    .replace(/^(www\.|m\.)?twitch\.tv\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase()
  if (!/^[a-z0-9_]{4,25}$/.test(s)) throw httpError(400, 'Bitte einen Twitch-Namen oder Link eingeben, z. B. twitch.tv/name')
  return s
}

// Cache der Live-/Profildaten je Version (Twitch nur minütlich abfragen)
const STREAMER_MS = 60 * 1000
const streamerViewCache = new Map()

async function getStreamerView(version) {
  const hit = streamerViewCache.get(version)
  if (hit && Date.now() - hit.at < STREAMER_MS) return hit.data

  const entries = (await readStreamers())[version]
  let profiles = new Map()
  let live = new Set()

  if (twitchConfigured() && entries.length > 0) {
    const logins = entries.map((e) => `login=${encodeURIComponent(e.login)}`).join('&')
    const userLogins = entries.map((e) => `user_login=${encodeURIComponent(e.login)}`).join('&')
    const [users, streams] = await Promise.all([
      twitchGet(`/users?${logins}`),
      twitchGet(`/streams?first=100&${userLogins}`),
    ])
    profiles = new Map(users.data.map((u) => [u.login.toLowerCase(), u]))
    live = new Set(streams.data.map((s) => s.user_login.toLowerCase()))
  }

  const data = {
    configured: twitchConfigured(),
    streamers: entries.map((e) => {
      const u = profiles.get(e.login)
      return {
        id: e.id,
        login: e.login,
        displayName: u?.display_name ?? e.login,
        url: `https://www.twitch.tv/${e.login}`,
        profileImageUrl: u?.profile_image_url ?? null,
        bio: u?.description ?? '',
        live: twitchConfigured() ? live.has(e.login) : null,
      }
    }),
  }
  streamerViewCache.set(version, { at: Date.now(), data })
  return data
}

// ---------- Request-Helfer ----------
async function readBody(req) {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 65536) throw httpError(413, 'Anfrage zu groß')
  }
  return raw
}

async function readJson(req) {
  try {
    return JSON.parse((await readBody(req)) || '{}')
  } catch (err) {
    if (err?.status) throw err
    throw httpError(400, 'Ungültiges JSON')
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

// ---------- Static Files ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

async function serveStatic(req, res) {
  if (!existsSync(DIST)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('dist/ fehlt – erst `npm run build` ausführen (oder `npm run dev` nutzen)')
  }
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = normalize(join(DIST, urlPath))
  const info = file.startsWith(DIST) ? await stat(file).catch(() => null) : null
  // Verzeichnisse, unbekannte Pfade und Pfad-Ausbrüche → SPA-Fallback auf index.html
  if (!info || info.isDirectory()) file = join(DIST, 'index.html')
  const body = await readFile(file)
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' })
  res.end(body)
}

// ---------- Routen ----------
async function handleApi(req, res, url) {
  const path = url.pathname
  const method = req.method

  // Roster & Wappen (öffentlich, nur lesend)
  if (path === '/api/roster' && method === 'GET') {
    const version = versionParam(url)
    const entry = await getRoster(version).catch((err) => {
      throw httpError(502, err instanceof Error ? err.message : 'Unbekannter Fehler')
    })
    return sendJson(res, 200, { version, fetchedAt: new Date(entry.at).toISOString(), members: entry.members })
  }

  if (path === '/api/crest' && method === 'GET') {
    const version = versionParam(url)
    const data = await getCrest(version).catch((err) => {
      throw httpError(502, err instanceof Error ? err.message : 'Unbekannter Fehler')
    })
    return sendJson(res, 200, data)
  }

  if (path === '/api/character' && method === 'GET') {
    const version = versionParam(url)
    const name = url.searchParams.get('name') ?? ''
    const realm = url.searchParams.get('realm') || undefined
    if (!name.trim()) throw httpError(400, 'Name fehlt')
    return sendJson(res, 200, await lookupCharacter(version, name, realm))
  }

  // Admin-Anmeldung
  if (path === '/api/admin/login' && method === 'POST') {
    const { password } = await readJson(req)
    if (!checkAdminPassword(password)) return sendJson(res, 401, { ok: false })
    return sendJson(res, 200, { ok: true, token: newSession() })
  }

  if (path === '/api/admin/check' && method === 'GET') {
    if (!isAdminRequest(req)) throw httpError(401, 'Nicht angemeldet')
    return sendJson(res, 200, { ok: true })
  }

  if (path === '/api/admin/logout' && method === 'POST') {
    sessions.delete(bearerToken(req))
    return sendJson(res, 200, { ok: true })
  }

  // Events lesen (öffentlich)
  if (path === '/api/events' && method === 'GET') {
    const version = versionParam(url)
    const store = await readStore()
    return sendJson(res, 200, store[version])
  }

  // Event anlegen (Admin)
  if (path === '/api/events' && method === 'POST') {
    requireAdmin(req)
    const version = versionParam(url)
    const body = await readJson(req)
    const raid = cleanRaid({ ...body, id: randomUUID(), slots: {}, signups: [] })
    const store = await readStore()
    store[version].push(raid)
    await writeStore()
    return sendJson(res, 201, raid)
  }

  const eventMatch = path.match(/^\/api\/events\/([\w-]+)(\/signups)?$/)
  if (eventMatch) {
    const [, id, isSignup] = eventMatch
    const version = versionParam(url)
    const store = await readStore()

    // Anmelden (öffentlich): Klasse wird serverseitig über Blizzard ermittelt
    if (isSignup && method === 'POST') {
      const raid = findRaid(store, version, id)
      const body = await readJson(req)
      if (!ROLES.includes(body.main)) throw httpError(400, 'Hauptrolle ungültig')
      const alt = body.alt ? body.alt : null
      if (alt && !ROLES.includes(alt)) throw httpError(400, 'Alternativrolle ungültig')
      if (alt === body.main) throw httpError(400, 'Haupt- und Alternativrolle müssen verschieden sein')

      const parsed = parseSignupName(version, body.name)
      const info = await lookupCharacter(version, parsed.name, parsed.realm)
      const character = {
        name: GUILDS[version].realms ? info.name : parsed.name,
        ...(info.realm ? { realm: info.realm } : {}),
        className: info.className,
      }

      const key = normKey(character)
      const taken = [...ROLES.flatMap((r) => raid.slots[r]), ...raid.signups.map((s) => s.character)]
      if (taken.some((c) => normKey(c) === key)) throw httpError(409, 'Dieser Charakter ist bereits eingetragen')

      raid.signups.push({ id: randomUUID(), character, main: body.main, alt, createdAt: new Date().toISOString() })
      await writeStore()
      return sendJson(res, 200, raid)
    }

    // Event ändern / löschen (Admin)
    if (!isSignup && method === 'PUT') {
      requireAdmin(req)
      const body = await readJson(req)
      if (body.id !== id) throw httpError(400, 'ID stimmt nicht überein')
      findRaid(store, version, id)
      const cleaned = cleanRaid(body)
      store[version] = store[version].map((r) => (r.id === id ? cleaned : r))
      await writeStore()
      return sendJson(res, 200, cleaned)
    }

    if (!isSignup && method === 'DELETE') {
      requireAdmin(req)
      findRaid(store, version, id)
      store[version] = store[version].filter((r) => r.id !== id)
      await writeStore()
      return sendJson(res, 200, { ok: true })
    }
  }

  // ---------- Umfragen ----------
  // Umfragen lesen (öffentlich)
  if (path === '/api/polls' && method === 'GET') {
    const version = versionParam(url)
    const store = await readPolls()
    return sendJson(res, 200, store[version])
  }

  // Umfrage anlegen (Admin)
  if (path === '/api/polls' && method === 'POST') {
    requireAdmin(req)
    const version = versionParam(url)
    const poll = cleanPoll(await readJson(req))
    const store = await readPolls()
    store[version].push(poll)
    await writePolls()
    return sendJson(res, 201, poll)
  }

  // Umfrage beenden / wieder öffnen (Admin) und löschen (Admin)
  const pollMatch = path.match(/^\/api\/polls\/([\w-]+)$/)
  if (pollMatch) {
    const [, id] = pollMatch
    const version = versionParam(url)

    if (method === 'PUT') {
      requireAdmin(req)
      const body = await readJson(req)
      if (typeof body.closed !== 'boolean') throw httpError(400, 'closed fehlt')
      const store = await readPolls()
      const poll = findPoll(store, version, id)
      poll.closed = body.closed
      await writePolls()
      return sendJson(res, 200, poll)
    }

    if (method === 'DELETE') {
      requireAdmin(req)
      const store = await readPolls()
      findPoll(store, version, id)
      store[version] = store[version].filter((p) => p.id !== id)
      await writePolls()
      return sendJson(res, 200, { ok: true })
    }
  }

  // Antwort absenden (öffentlich): Charakter wird über Blizzard ermittelt, bestehende Antwort wird überschrieben
  const pollResponseMatch = path.match(/^\/api\/polls\/([\w-]+)\/responses$/)
  if (pollResponseMatch && method === 'POST') {
    const [, id] = pollResponseMatch
    const version = versionParam(url)
    const store = await readPolls()
    const poll = findPoll(store, version, id)
    if (poll.closed) throw httpError(403, 'Diese Umfrage ist beendet')

    const body = await readJson(req)
    const name = String(body.name ?? '').trim()
    const realm = typeof body.realm === 'string' && body.realm.trim() ? body.realm.trim() : null
    if (!name) throw httpError(400, 'Name fehlt')
    if (GUILDS[version].realms && !realm) throw httpError(400, 'Realm fehlt')
    const answers = cleanAnswers(poll, body.answers)

    const parsed = parseSignupName(version, realm ? `${name}-${realm}` : name)
    const info = await lookupCharacter(version, parsed.name, parsed.realm)
    const character = {
      name: GUILDS[version].realms ? info.name : parsed.name,
      ...(info.realm ? { realm: info.realm } : {}),
      className: info.className,
    }

    const now = new Date().toISOString()
    const key = normKey(character)
    const existing = poll.responses.find((r) => normKey(r.character) === key)
    if (existing) {
      existing.character = character
      existing.answers = answers
      existing.updatedAt = now
    } else {
      poll.responses.push({ id: randomUUID(), character, answers, createdAt: now, updatedAt: now })
    }
    await writePolls()
    return sendJson(res, 200, poll)
  }

  // Antwort entfernen (Admin)
  const pollResponseDelete = path.match(/^\/api\/polls\/([\w-]+)\/responses\/([\w-]+)$/)
  if (pollResponseDelete && method === 'DELETE') {
    requireAdmin(req)
    const [, id, responseId] = pollResponseDelete
    const version = versionParam(url)
    const store = await readPolls()
    const poll = findPoll(store, version, id)
    poll.responses = poll.responses.filter((r) => r.id !== responseId)
    await writePolls()
    return sendJson(res, 200, poll)
  }

  // ---------- Streamer ----------
  // Streamer lesen (öffentlich): Profil, Bio und Live-Status von Twitch
  if (path === '/api/streamers' && method === 'GET') {
    const version = versionParam(url)
    return sendJson(res, 200, await getStreamerView(version))
  }

  // Streamer hinzufügen (Admin); der Kanal wird bei Twitch geprüft
  if (path === '/api/streamers' && method === 'POST') {
    requireAdmin(req)
    const version = versionParam(url)
    const login = parseTwitchLogin((await readJson(req)).login)
    const store = await readStreamers()
    if (store[version].some((e) => e.login === login)) throw httpError(409, 'Dieser Streamer ist bereits eingetragen')

    const users = await twitchGet(`/users?login=${encodeURIComponent(login)}`)
    if (!users.data?.length) throw httpError(404, 'Twitch-Kanal nicht gefunden')

    const entry = { id: randomUUID(), login, createdAt: new Date().toISOString() }
    store[version].push(entry)
    await writeStreamers()
    streamerViewCache.delete(version)
    return sendJson(res, 201, entry)
  }

  // Streamer entfernen (Admin)
  const streamerMatch = path.match(/^\/api\/streamers\/([\w-]+)$/)
  if (streamerMatch && method === 'DELETE') {
    requireAdmin(req)
    const [, id] = streamerMatch
    const version = versionParam(url)
    const store = await readStreamers()
    if (!store[version].some((e) => e.id === id)) throw httpError(404, 'Streamer nicht gefunden')
    store[version] = store[version].filter((e) => e.id !== id)
    await writeStreamers()
    streamerViewCache.delete(version)
    return sendJson(res, 200, { ok: true })
  }

  throw httpError(404, 'Nicht gefunden')
}

// ---------- Server ----------
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')

  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url)
    } catch (err) {
      const status = err?.status ?? 500
      if (status >= 500) console.error(err)
      if (!res.headersSent) sendJson(res, status, { error: err instanceof Error ? err.message : 'Unbekannter Fehler' })
    }
    return
  }

  try {
    await serveStatic(req, res)
  } catch (err) {
    console.error('Static-Fehler:', err)
    res.writeHead(500)
    res.end('Serverfehler')
  }
})

server.listen(PORT, HOST, () => {
  console.log(`Server läuft auf http://${HOST}:${PORT}`)
})
