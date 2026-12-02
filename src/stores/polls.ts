import { reactive } from 'vue'
import type { GameVersion, Poll } from '../types'
import { api } from './raids'

// ---------- Umfragen (vom Server geladen, gemeinsam für alle) ----------
export const polls = reactive<Record<GameVersion, Poll[]>>({ retail: [], forever: [] })
export const pollsLoaded = reactive<Record<GameVersion, boolean>>({ retail: false, forever: false })

function replacePoll(version: GameVersion, poll: Poll) {
  const list = polls[version]
  const i = list.findIndex((p) => p.id === poll.id)
  if (i >= 0) list[i] = poll
  else list.push(poll)
}

export async function loadPolls(version: GameVersion) {
  const list = await api<Poll[]>(`/polls?version=${version}`)
  polls[version].splice(0, polls[version].length, ...list)
  pollsLoaded[version] = true
}

export interface PollDraft {
  title: string
  description: string
  questions: { text: string; multiple: boolean; options: string[] }[]
}

export async function createPoll(version: GameVersion, input: PollDraft): Promise<Poll> {
  const poll = await api<Poll>(`/polls?version=${version}`, { method: 'POST', body: JSON.stringify(input) })
  replacePoll(version, poll)
  return poll
}

/** Umfrage als beendet markieren bzw. wieder öffnen (Admin) */
export async function setPollClosed(version: GameVersion, pollId: string, closed: boolean): Promise<Poll> {
  const poll = await api<Poll>(`/polls/${pollId}?version=${version}`, {
    method: 'PUT',
    body: JSON.stringify({ closed }),
  })
  replacePoll(version, poll)
  return poll
}

export async function deletePoll(version: GameVersion, pollId: string) {
  await api(`/polls/${pollId}?version=${version}`, { method: 'DELETE' })
  const list = polls[version]
  polls[version].splice(0, list.length, ...list.filter((p) => p.id !== pollId))
}

/** Antwort absenden; ein erneutes Absenden desselben Charakters überschreibt die Antwort */
export async function submitPollResponse(
  version: GameVersion,
  pollId: string,
  input: { name: string; realm?: string; answers: Record<string, string[]> },
): Promise<Poll> {
  const poll = await api<Poll>(`/polls/${pollId}/responses?version=${version}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  replacePoll(version, poll)
  return poll
}

/** Antwort eines Teilnehmers entfernen (Admin) */
export async function removePollResponse(version: GameVersion, pollId: string, responseId: string): Promise<Poll> {
  const poll = await api<Poll>(`/polls/${pollId}/responses/${responseId}?version=${version}`, { method: 'DELETE' })
  replacePoll(version, poll)
  return poll
}
