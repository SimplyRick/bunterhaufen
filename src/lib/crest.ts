import type { GameVersion } from '../types'

export interface RGBA {
  r: number
  g: number
  b: number
  a: number
}

export interface Crest {
  emblem: { url: string; color: RGBA }
  border: { url: string; color: RGBA }
  background: { color: RGBA }
}

const cache = new Map<GameVersion, Promise<Crest>>()

/** Wappen einer Version laden (einmal pro Version, Ergebnis wird gemerkt) */
export function fetchCrest(version: GameVersion): Promise<Crest> {
  let pending = cache.get(version)
  if (!pending) {
    pending = fetch(`./api/crest?version=${version}`).then(async (res) => {
      if (!res.ok) throw new Error(`Status ${res.status}`)
      return (await res.json()) as Crest
    })
    // Fehler nicht dauerhaft cachen, damit ein neuer Versuch möglich ist
    pending.catch(() => cache.delete(version))
    cache.set(version, pending)
  }
  return pending
}

export function rgbaCss(c: RGBA): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})`
}

function toHsl(c: RGBA): { h: number; s: number; l: number } {
  const r = c.r / 255
  const g = c.g / 255
  const b = c.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let s = 0
  let h = 0
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s, l }
}

function hslCss(c: { h: number; s: number; l: number }): string {
  return `hsl(${c.h.toFixed(0)} ${(c.s * 100).toFixed(0)}% ${(c.l * 100).toFixed(0)}%)`
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * Akzentfarben aus dem Wappen ableiten: die zwei farbigsten Wappenfarben,
 * auf Werte gebracht, die auf dunklem Hintergrund lesbar sind.
 */
export function deriveAccents(crest: Crest): { accent: string; accent2: string } {
  const [first, second] = [crest.emblem.color, crest.border.color, crest.background.color]
    .map(toHsl)
    .sort((a, b) => b.s - a.s)

  // Nahezu graue Wappenfarben würden sonst einen zufälligen Farbstich bekommen → neutral bleiben
  const accent2 =
    second.s < 0.1
      ? hslCss({ h: 0, s: 0, l: clamp(second.l, 0.4, 0.7) })
      : hslCss({ h: second.h, s: clamp(second.s, 0.3, 0.9), l: clamp(second.l, 0.4, 0.6) })

  return {
    accent: hslCss({ h: first.h, s: clamp(first.s, 0.6, 0.9), l: clamp(first.l, 0.5, 0.65) }),
    accent2,
  }
}
