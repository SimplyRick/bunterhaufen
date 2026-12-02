<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import CharacterCard from '../components/CharacterCard.vue'
import { lookupCharacter } from '../lib/characters'
import { parseCharacterInput } from '../lib/armory'
import { CLASS_COLORS } from '../config/wow'
import { VERSIONS } from '../config/versions'
import { ui } from '../stores/raids'
import {
  createPoll,
  deletePoll,
  loadPolls,
  polls,
  pollsLoaded,
  removePollResponse,
  setPollClosed,
  submitPollResponse,
} from '../stores/polls'
import type { Character, GameVersion, Poll, WowClass } from '../types'

const route = useRoute()
const version = computed(() => route.params.version as GameVersion)
const cfg = computed(() => VERSIONS[version.value])

const list = computed(() => [...polls[version.value]].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
const selectedId = ref<string | null>(null)
const selected = computed(() => list.value.find((p) => p.id === selectedId.value) ?? null)
const pageError = ref('')

function msg(e: unknown): string {
  return e instanceof Error ? e.message : 'Unbekannter Fehler'
}

function classColor(name: string): string {
  return CLASS_COLORS[name as WowClass] ?? 'var(--text)'
}

// Umfragen der Version laden, bei Versionswechsel neu
watch(
  version,
  async (v) => {
    selectedId.value = null
    pageError.value = ''
    try {
      await loadPolls(v)
    } catch (e) {
      pageError.value = msg(e)
    }
  },
  { immediate: true },
)

// ---------- Umfrage anlegen (Admin) ----------
function newQuestion() {
  return { text: '', multiple: false, options: ['', ''] }
}

const form = reactive<{ title: string; description: string; questions: ReturnType<typeof newQuestion>[]; busy: boolean; error: string }>({
  title: '',
  description: '',
  questions: [newQuestion()],
  busy: false,
  error: '',
})

function addQuestion() {
  form.questions.push(newQuestion())
}

function removeQuestion(index: number) {
  if (form.questions.length > 1) form.questions.splice(index, 1)
}

function addOption(q: ReturnType<typeof newQuestion>) {
  q.options.push('')
}

function removeOption(q: ReturnType<typeof newQuestion>, index: number) {
  if (q.options.length > 2) q.options.splice(index, 1)
}

function resetForm() {
  form.title = ''
  form.description = ''
  form.questions = [newQuestion()]
  form.error = ''
}

async function submitPoll() {
  if (form.busy) return
  const title = form.title.trim()
  if (!title) {
    form.error = 'Bitte einen Titel eingeben'
    return
  }
  const questions = form.questions.map((q) => ({
    text: q.text.trim(),
    multiple: q.multiple,
    options: q.options.map((o) => o.trim()).filter(Boolean),
  }))
  if (questions.some((q) => !q.text)) {
    form.error = 'Jede Frage braucht einen Text'
    return
  }
  if (questions.some((q) => q.options.length < 2)) {
    form.error = 'Jede Frage braucht mindestens zwei Antwortoptionen'
    return
  }
  form.busy = true
  form.error = ''
  try {
    const poll = await createPoll(version.value, { title, description: form.description.trim(), questions })
    selectedId.value = poll.id
    resetForm()
  } catch (e) {
    form.error = msg(e)
  } finally {
    form.busy = false
  }
}

// ---------- Ausgewählte Umfrage: beenden, löschen (Admin) ----------
async function toggleClosed(e: Event) {
  const poll = selected.value
  if (!poll) return
  const input = e.target as HTMLInputElement
  try {
    await setPollClosed(version.value, poll.id, input.checked)
    pageError.value = ''
  } catch (err) {
    pageError.value = msg(err)
    input.checked = poll.closed
  }
}

async function removeSelectedPoll() {
  const poll = selected.value
  if (!poll) return
  if (!window.confirm(`Umfrage "${poll.title}" wirklich löschen?`)) return
  try {
    await deletePoll(version.value, poll.id)
    selectedId.value = null
  } catch (e) {
    pageError.value = msg(e)
  }
}

async function removeResponse(responseId: string) {
  const poll = selected.value
  if (!poll) return
  try {
    await removePollResponse(version.value, poll.id, responseId)
  } catch (e) {
    pageError.value = msg(e)
  }
}

// ---------- Teilnahme: Charakter suchen und setzen, Antworten geben, absenden ----------
const voterInput = ref('')
const voterError = ref('')
const voterBusy = ref(false)
const voter = ref<Character | null>(null)
const answers = reactive<Record<string, string[]>>({})
const submitBusy = ref(false)
const submitError = ref('')
const submitDone = ref('')

function clearAnswers() {
  for (const key of Object.keys(answers)) delete answers[key]
}

function resetVoting() {
  voterInput.value = ''
  voterError.value = ''
  voter.value = null
  clearAnswers()
  submitError.value = ''
  submitDone.value = ''
}

watch(selectedId, resetVoting)

function sameCharacter(a: Character, b: Character): boolean {
  return a.name.toLowerCase() === b.name.toLowerCase() && (a.realm ?? '').toLowerCase() === (b.realm ?? '').toLowerCase()
}

async function setVoter() {
  const poll = selected.value
  if (!poll || voterBusy.value || poll.closed) return
  const parsed = parseCharacterInput(voterInput.value, cfg.value.hasRealms)
  if (!parsed) {
    voterError.value = cfg.value.hasRealms ? 'Format: Name-Realm, z. B. Thrall-Blackrock' : 'Nur den Namen eingeben, z. B. Ayu Oli'
    return
  }
  voterBusy.value = true
  voterError.value = ''
  submitError.value = ''
  submitDone.value = ''
  try {
    const info = await lookupCharacter(version.value, parsed.name, parsed.realm)
    const character: Character = {
      // Forever-Profile liefern nur den Vornamen → eingegebenen vollen Namen behalten
      name: cfg.value.hasRealms ? info.name : parsed.name,
      realm: info.realm ?? parsed.realm,
      className: info.className as WowClass,
    }
    voter.value = character
    // Bereits abgegebene Antworten dieses Charakters vorausfüllen
    clearAnswers()
    const previous = poll.responses.find((r) => sameCharacter(r.character, character))
    if (previous) Object.assign(answers, JSON.parse(JSON.stringify(previous.answers)))
    voterInput.value = ''
  } catch (e) {
    voterError.value = msg(e)
  } finally {
    voterBusy.value = false
  }
}

function clearVoter() {
  voter.value = null
  clearAnswers()
  submitError.value = ''
  submitDone.value = ''
}

function isChecked(questionId: string, optionId: string): boolean {
  return answers[questionId]?.includes(optionId) ?? false
}

function toggleMultiple(questionId: string, optionId: string, checked: boolean) {
  const current = answers[questionId] ?? []
  answers[questionId] = checked ? [...current, optionId] : current.filter((id) => id !== optionId)
}

function pickSingle(questionId: string, optionId: string) {
  answers[questionId] = [optionId]
}

async function submitAnswers() {
  const poll = selected.value
  if (!poll || !voter.value || submitBusy.value || poll.closed) return
  const missing = poll.questions.find((q) => !answers[q.id]?.length)
  if (missing) {
    submitError.value = `Bitte beantworte: ${missing.text}`
    submitDone.value = ''
    return
  }
  submitBusy.value = true
  submitError.value = ''
  submitDone.value = ''
  try {
    await submitPollResponse(version.value, poll.id, {
      name: voter.value.name,
      realm: voter.value.realm,
      answers: JSON.parse(JSON.stringify(answers)),
    })
    submitDone.value = 'Deine Antworten sind gespeichert. Erneutes Absenden überschreibt sie.'
  } catch (e) {
    submitError.value = msg(e)
  } finally {
    submitBusy.value = false
  }
}

// ---------- Ergebnis ----------
function votersFor(poll: Poll, questionId: string, optionId: string): Poll['responses'] {
  return poll.responses.filter((r) => r.answers[questionId]?.includes(optionId))
}

function percentFor(poll: Poll, questionId: string, optionId: string): number {
  if (poll.responses.length === 0) return 0
  return (votersFor(poll, questionId, optionId).length / poll.responses.length) * 100
}
</script>

<template>
  <section>
    <header class="page-head">
      <div>
        <h1>Umfragen</h1>
        <p class="muted">Abstimmungen der Gilde. Charakter suchen und setzen, Antworten wählen, absenden.</p>
      </div>
    </header>

    <p v-if="pageError" class="error page-error">{{ pageError }}</p>

    <div class="raids-layout">
      <aside class="panel">
        <h2>Umfragen</h2>

        <form v-if="ui.admin" class="form" @submit.prevent="submitPoll">
          <h3>Neue Umfrage</h3>
          <input v-model="form.title" placeholder="Titel, z. B. Raid-Tage im Dezember" />
          <textarea v-model="form.description" placeholder="Beschreibung (optional)"></textarea>

          <div v-for="(q, qi) in form.questions" :key="qi" class="poll-draft">
            <div class="poll-draft-head">
              <small class="muted">Frage {{ qi + 1 }}</small>
              <button
                type="button"
                class="icon-btn"
                :disabled="form.questions.length === 1"
                title="Frage entfernen"
                @click="removeQuestion(qi)"
              >×</button>
            </div>
            <input v-model="q.text" placeholder="Fragetext" />
            <label class="check">
              <input v-model="q.multiple" type="checkbox" />
              Mehrere Antworten erlaubt
            </label>
            <div v-for="(_, oi) in q.options" :key="oi" class="option-draft">
              <input v-model="q.options[oi]" :placeholder="`Antwort ${oi + 1}`" />
              <button
                type="button"
                class="icon-btn"
                :disabled="q.options.length <= 2"
                title="Antwort entfernen"
                @click="removeOption(q, oi)"
              >×</button>
            </div>
            <button type="button" class="small-btn" @click="addOption(q)">+ Antwort</button>
          </div>

          <button type="button" @click="addQuestion">+ Frage</button>
          <button type="submit" class="btn" :disabled="form.busy">{{ form.busy ? 'Speichere …' : 'Umfrage anlegen' }}</button>
          <p class="error msg-slot">{{ form.error }}</p>
        </form>

        <div class="list-divider"></div>

        <p v-if="!pollsLoaded[version]" class="muted">Lade Umfragen …</p>
        <p v-else-if="list.length === 0" class="muted">Noch keine Umfragen.</p>
        <ul class="event-list">
          <li v-for="p in list" :key="p.id">
            <button class="event" :class="{ active: p.id === selectedId }" @click="selectedId = p.id">
              <strong>{{ p.title }}</strong>
              <small class="muted">
                {{ p.closed ? 'Beendet' : 'Offen' }} · {{ p.questions.length }} Fragen · {{ p.responses.length }} Teilnehmer
              </small>
            </button>
          </li>
        </ul>
      </aside>

      <div v-if="selected" class="panel board">
        <header class="board-head">
          <div class="event-head">
            <div class="title-row">
              <h2>{{ selected.title }}</h2>
              <span class="status" :class="{ closed: selected.closed }">{{ selected.closed ? 'Beendet' : 'Offen' }}</span>
            </div>
            <p v-if="selected.description" class="poll-desc">{{ selected.description }}</p>
            <small class="muted">{{ selected.responses.length }} Teilnehmer</small>
          </div>
          <div v-if="ui.admin" class="admin-actions">
            <label class="check">
              <input type="checkbox" :checked="selected.closed" @change="toggleClosed" />
              Als beendet markieren
            </label>
            <button class="danger" @click="removeSelectedPoll">Umfrage löschen</button>
          </div>
        </header>

        <!-- Teilnahme -->
        <section class="poll-section">
          <h3>Teilnehmen</h3>
          <p v-if="selected.closed" class="muted small">Diese Umfrage ist beendet. Es können keine Antworten mehr abgegeben werden.</p>

          <template v-else>
            <form v-if="!voter" class="voter-form" @submit.prevent="setVoter">
              <input
                v-model="voterInput"
                :placeholder="cfg.hasRealms ? 'Name-Realm' : 'Name, z. B. Ayu Oli'"
                aria-label="Charakter"
              />
              <button type="submit" :disabled="voterBusy">{{ voterBusy ? 'Suche …' : 'Setzen' }}</button>
            </form>
            <div v-else class="voter-set">
              <CharacterCard :character="voter" :version="version" />
              <button type="button" @click="clearVoter">Ändern</button>
            </div>
            <p class="msg-slot error">{{ voterError }}</p>

            <form v-if="voter" class="poll-answers" @submit.prevent="submitAnswers">
              <fieldset v-for="q in selected.questions" :key="q.id" class="poll-question">
                <legend>
                  {{ q.text }}
                  <small class="muted">{{ q.multiple ? '(mehrere Antworten möglich)' : '(eine Antwort)' }}</small>
                </legend>
                <label v-for="o in q.options" :key="o.id" class="option">
                  <input
                    v-if="q.multiple"
                    type="checkbox"
                    :checked="isChecked(q.id, o.id)"
                    @change="toggleMultiple(q.id, o.id, ($event.target as HTMLInputElement).checked)"
                  />
                  <input
                    v-else
                    type="radio"
                    :name="q.id"
                    :checked="isChecked(q.id, o.id)"
                    @change="pickSingle(q.id, o.id)"
                  />
                  <span>{{ o.text }}</span>
                </label>
              </fieldset>

              <div class="submit-row">
                <button type="submit" class="btn" :disabled="submitBusy">{{ submitBusy ? 'Sende …' : 'Absenden' }}</button>
                <p class="msg-slot" :class="submitError ? 'error' : 'success'">{{ submitError || submitDone }}</p>
              </div>
            </form>
          </template>
        </section>

        <!-- Ergebnis -->
        <section class="poll-section">
          <h3>Ergebnis <small class="muted">{{ selected.responses.length }}</small></h3>
          <p v-if="selected.responses.length === 0" class="muted small">Noch keine Antworten.</p>

          <div v-for="q in selected.questions" :key="q.id" class="result">
            <strong>{{ q.text }}</strong>
            <div v-for="o in q.options" :key="o.id" class="result-row">
              <div class="result-label">
                <span>{{ o.text }}</span>
                <small class="muted">{{ votersFor(selected, q.id, o.id).length }}</small>
              </div>
              <div class="bar">
                <div class="bar-fill" :style="{ width: percentFor(selected, q.id, o.id) + '%' }"></div>
              </div>
              <small v-if="votersFor(selected, q.id, o.id).length" class="muted voters">
                <template v-for="(r, ri) in votersFor(selected, q.id, o.id)" :key="r.id">
                  <span :style="{ color: classColor(r.character.className) }">{{ r.character.name }}</span><template v-if="ri < votersFor(selected, q.id, o.id).length - 1">, </template>
                </template>
              </small>
            </div>
          </div>

          <ul v-if="ui.admin && selected.responses.length" class="voter-list">
            <li v-for="r in selected.responses" :key="r.id">
              <span>
                <span :style="{ color: classColor(r.character.className) }">{{ r.character.name }}</span>
                <small v-if="r.character.realm" class="muted"> · {{ r.character.realm }}</small>
              </span>
              <button class="icon-btn" title="Antwort entfernen" @click="removeResponse(r.id)">×</button>
            </li>
          </ul>
        </section>
      </div>

      <div v-else class="panel muted">Wähle links eine Umfrage aus.</div>
    </div>
  </section>
</template>
