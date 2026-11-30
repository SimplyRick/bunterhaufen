import type { Raid, Role } from '../types'

// Reine Funktionen auf einer Kopie des Events. Die Änderung wird danach an den Server geschickt.

export function cloneRaid(raid: Raid): Raid {
  return JSON.parse(JSON.stringify(raid)) as Raid
}

/**
 * Charakter aus einer Spalte in eine andere (oder dieselbe) verschieben.
 * `to.index` ist die Einfügeposition, bezogen auf den Zustand VOR dem Verschieben.
 */
export function moveSlot(raid: Raid, from: { role: Role; index: number }, to: { role: Role; index: number }) {
  const [item] = raid.slots[from.role].splice(from.index, 1)
  if (!item) return
  // Innerhalb derselben Spalte verschiebt das Entfernen die Position nach hinten um eins
  const target = from.role === to.role && from.index < to.index ? to.index - 1 : to.index
  raid.slots[to.role].splice(target, 0, item)
}

export function removeSlot(raid: Raid, role: Role, index: number) {
  raid.slots[role].splice(index, 1)
}

/** Anmeldung von der Warteliste in eine Spalte übernehmen */
export function promoteSignup(raid: Raid, signupId: string, role: Role, index: number) {
  const i = raid.signups.findIndex((s) => s.id === signupId)
  if (i < 0) return
  const [signup] = raid.signups.splice(i, 1)
  raid.slots[role].splice(index, 0, signup.character)
}

export function removeSignup(raid: Raid, signupId: string) {
  raid.signups = raid.signups.filter((s) => s.id !== signupId)
}
