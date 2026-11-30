<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import CharacterCard from '../components/CharacterCard.vue'
import RoleIcon from '../components/RoleIcon.vue'
import { createEvent, deleteEvent, events, loadEvents, loaded, saveEvent, signUp, ui } from '../stores/raids'
import { cloneRaid, moveSlot, promoteSignup, removeSignup, removeSlot } from '../lib/raidOps'
import { lookupCharacter } from '../lib/characters'
import { parseCharacterInput } from '../lib/armory'
import { CLASS_COLORS, DIFFICULTY_OPTIONS, EVENT_TYPES, EVENT_TYPE_LABELS, ROLES, ROLE_LABELS, classIconUrl } from '../config/wow'
import { VERSIONS } from '../config/versions'
import type { EventType, GameVersion, Raid, Role, WowClass } from '../types'

const route = useRoute()
const version = computed(() => route.params.version as GameVersion)
const cfg = computed(() => VERSIONS[version.value])

const list = computed(() => [...events[version.value]].sort((a, b) => a.start.localeCompare(b.start)))
const selectedId = ref<string | null>(null)
const selected = computed(() => list.value.find((r) => r.id === selectedId.value) ?? null)
const pageError = ref('')

function msg(e: unknown): string {
  return e instanceof Error ? e.message : 'Unbekannter Fehler'
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Events der Version laden, bei Versionswechsel neu
watch(
  version,
  async (v) => {
    selectedId.value = null
    pageError.value = ''
    try {
      await loadEvents(v)
    } catch (e) {
      pageError.value = msg(e)
    }
  },
  { immediate: true },
)

// ---------- Event anlegen / löschen (Admin) ----------
const form = reactive<{ type: EventType; title: string; start: string; difficulty: string }>({
  type: 'raid',
  title: '',
  start: '',
  difficulty: '',
})

const difficultyOptions = computed(() => DIFFICULTY_OPTIONS[version.value][form.type])

function resetDifficulty() {
  form.difficulty = difficultyOptions.value?.[0] ?? ''
}
watch([() => form.type, version], resetDifficulty, { immediate: true })

async function submitEvent() {
  if (!form.title.trim() || !form.start) return
  try {
    const raid = await createEvent(version.value, {
      type: form.type,
      title: form.title.trim(),
      start: form.start,
      difficulty: form.difficulty.trim(),
    })
    selectedId.value = raid.id
    form.title = ''
    pageError.value = ''
  } catch (e) {
    pageError.value = msg(e)
  }
}

async function removeSelectedEvent() {
  if (!selected.value) return
  if (!window.confirm(`Event "${selected.value.title}" wirklich löschen?`)) return
  try {
    await deleteEvent(version.value, selected.value.id)
    selectedId.value = null
  } catch (e) {
    pageError.value = msg(e)
  }
}

// ---------- Titel, Datum und Uhrzeit bearbeiten (Admin) ----------
const editing = ref(false)
const editForm = reactive({ title: '', start: '' })

watch(selectedId, () => {
  editing.value = false
})

function startEdit() {
  if (!selected.value) return
  editForm.title = selected.value.title
  editForm.start = selected.value.start
  editing.value = true
}

async function saveEditEvent() {
  const title = editForm.title.trim()
  const start = editForm.start
  if (!title || !start) return
  await edit((r) => {
    r.title = title
    r.start = start
  })
  editing.value = false
}

// ---------- Änderungen am Event (Admin) ----------
// Jede Änderung: Kopie erstellen, verändern, an den Server schicken, Antwort übernehmen
async function edit(mutate: (r: Raid) => void) {
  if (!selected.value) return
  const next = cloneRaid(selected.value)
  mutate(next)
  try {
    await saveEvent(version.value, next)
    pageError.value = ''
  } catch (e) {
    pageError.value = msg(e)
    // Bei Fehler den Stand vom Server neu laden
    await loadEvents(version.value).catch(() => {})
  }
}

// ---------- Anmeldung auf die Warteliste (alle) ----------
const signupForm = reactive<{ name: string; main: Role; alt: Role | ''; busy: boolean; error: string; done: string }>({
  name: '',
  main: 'dps',
  alt: '',
  busy: false,
  error: '',
  done: '',
})

watch(selectedId, () => {
  signupForm.error = ''
  signupForm.done = ''
})

async function submitSignup() {
  if (!selected.value || signupForm.busy) return
  if (!signupForm.name.trim()) {
    signupForm.error = cfg.value.hasRealms ? 'Name-Realm eingeben, z. B. Thrall-Blackrock' : 'Namen eingeben, z. B. Ayu Oli'
    return
  }
  if (signupForm.alt && signupForm.alt === signupForm.main) {
    signupForm.error = 'Haupt- und Alternativrolle müssen verschieden sein'
    return
  }
  signupForm.busy = true
  signupForm.error = ''
  signupForm.done = ''
  try {
    await signUp(version.value, selected.value.id, {
      name: signupForm.name.trim(),
      main: signupForm.main,
      alt: signupForm.alt || null,
    })
    signupForm.done = 'Du stehst auf der Warteliste.'
    signupForm.name = ''
  } catch (e) {
    signupForm.error = msg(e)
  } finally {
    signupForm.busy = false
  }
}

// ---------- Admin: Charakter direkt in eine Spalte eintragen ----------
const drafts = reactive<Record<Role, { input: string; error: string; busy: boolean }>>({
  tank: { input: '', error: '', busy: false },
  healer: { input: '', error: '', busy: false },
  dps: { input: '', error: '', busy: false },
})

async function addToSlot(role: Role) {
  if (!selected.value) return
  const draft = drafts[role]
  if (draft.busy) return
  const parsed = parseCharacterInput(draft.input, cfg.value.hasRealms)
  if (!parsed) {
    draft.error = cfg.value.hasRealms ? 'Format: Name-Realm, z. B. Thrall-Blackrock' : 'Nur den Namen eingeben, z. B. Ayu Oli'
    return
  }
  draft.busy = true
  draft.error = ''
  try {
    const info = await lookupCharacter(version.value, parsed.name, parsed.realm)
    const character = {
      // Forever-Profile liefern nur den Vornamen → eingegebenen vollen Namen behalten
      name: cfg.value.hasRealms ? info.name : parsed.name,
      realm: info.realm ?? parsed.realm,
      className: info.className as WowClass,
    }
    await edit((r) => r.slots[role].push(character))
    draft.input = ''
  } catch (e) {
    draft.error = msg(e)
  } finally {
    draft.busy = false
  }
}

// Erste Fehlermeldung der Spalten, gemeinsam unter dem Kader angezeigt
const kaderError = computed(() => ROLES.map((r) => drafts[r].error).find((e) => e) ?? '')

// ---------- Drag & Drop (Admin) ----------
type Drag = { kind: 'slot'; role: Role; index: number } | { kind: 'signup'; id: string }
const dragging = ref<Drag | null>(null)
const overRole = ref<Role | null>(null)

function startDrag(e: DragEvent, d: Drag) {
  dragging.value = d
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', '') // Firefox braucht Daten, damit der Drag startet
  }
}

function endDrag() {
  dragging.value = null
  overRole.value = null
}

// Auf einen Eintrag in einer Spalte: davor einfügen
function dropOnCard(role: Role, index: number) {
  const d = dragging.value
  endDrag()
  if (!d || !ui.admin) return
  if (d.kind === 'slot') edit((r) => moveSlot(r, { role: d.role, index: d.index }, { role, index }))
  else edit((r) => promoteSignup(r, d.id, role, index))
}

// Auf den freien Bereich einer Spalte: ans Ende anfügen
function dropOnColumn(role: Role) {
  if (!selected.value) return
  dropOnCard(role, selected.value.slots[role].length)
}

// Auf die Warteliste: Charakter aus einer Spalte zurücksetzen (nur Spalten-Einträge)
function dropOnWaitlist() {
  const d = dragging.value
  endDrag()
  if (!d || !ui.admin || d.kind !== 'slot') return
  edit((r) => {
    const character = r.slots[d.role][d.index]
    if (!character) return
    removeSlot(r, d.role, d.index)
    // Als Warteliste-Eintrag mit Hauptrolle = Spalte übernehmen
    r.signups.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      character,
      main: d.role,
      alt: null,
      createdAt: new Date().toISOString(),
    })
  })
}

function removeSlotEntry(role: Role, index: number) {
  edit((r) => removeSlot(r, role, index))
}

function removeSignupEntry(id: string) {
  edit((r) => removeSignup(r, id))
}

function classColor(name: string): string {
  return CLASS_COLORS[name as WowClass] ?? 'var(--text)'
}

const roleOptions: { value: Role; label: string }[] = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))
</script>

<template>
  <section>
    <header class="page-head">
      <div>
        <h1>Events</h1>
        <p class="muted">Geplante Events. Aufstellung: Tank · Heiler · DD.</p>
      </div>
    </header>

    <p v-if="pageError" class="error page-error">{{ pageError }}</p>

    <div class="raids-layout">
      <aside class="panel">
        <h2>Events</h2>

        <form v-if="ui.admin" class="form" @submit.prevent="submitEvent">
            <h3>Neues Event</h3>
            <input v-model="form.title" placeholder="Titel, z. B. Raid Mittwoch" required />
            <select v-model="form.type">
              <option v-for="t in EVENT_TYPES" :key="t" :value="t">{{ EVENT_TYPE_LABELS[t] }}</option>
            </select>
            <input v-model="form.start" type="datetime-local" required />
            <select v-if="difficultyOptions" v-model="form.difficulty">
              <option v-for="d in difficultyOptions" :key="d" :value="d">{{ d }}</option>
            </select>
            <input v-else v-model="form.difficulty" placeholder="Schwierigkeit / Info (optional)" />
            <button type="submit" class="btn">Event anlegen</button>
        </form>

        <div class="list-divider"></div>

        <p v-if="!loaded[version]" class="muted">Lade Events …</p>

        <p v-else-if="list.length === 0" class="muted">Noch keine Events geplant.</p>
        <ul class="event-list">
          <li v-for="r in list" :key="r.id">
            <button class="event" :class="{ active: r.id === selectedId }" @click="selectedId = r.id">
              <span class="event-date">{{ formatDate(r.start) }}</span>
              <strong>{{ r.title }}</strong>
              <small class="muted">
                {{ EVENT_TYPE_LABELS[r.type] }}<template v-if="r.difficulty"> · {{ r.difficulty }}</template>
                <template v-if="r.signups.length"> · {{ r.signups.length }} auf der Warteliste</template>
              </small>
            </button>
          </li>
        </ul>

      </aside>

      <div v-if="selected" class="panel board">
        <header class="board-head">
          <div class="event-head">
            <form v-if="editing" class="edit-form" @submit.prevent="saveEditEvent">
              <input v-model="editForm.title" required aria-label="Titel" />
              <input v-model="editForm.start" type="datetime-local" required aria-label="Datum und Uhrzeit" />
              <div class="edit-actions">
                <button type="submit" class="btn">Speichern</button>
                <button type="button" @click="editing = false">Abbrechen</button>
              </div>
            </form>
            <template v-else>
              <div class="title-row">
                <h2>{{ selected.title }}</h2>
                <button
                  v-if="ui.admin"
                  class="icon-btn pencil"
                  title="Titel, Datum und Uhrzeit bearbeiten"
                  aria-label="Event bearbeiten"
                  @click="startEdit"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
                    <path d="M13.5 6.5l4 4" />
                  </svg>
                </button>
              </div>
              <small class="muted">
                {{ EVENT_TYPE_LABELS[selected.type] }} · {{ formatDate(selected.start) }}<template v-if="selected.difficulty"> · {{ selected.difficulty }}</template>
              </small>
            </template>
          </div>
          <button v-if="ui.admin" class="danger" @click="removeSelectedEvent">Event löschen</button>
        </header>

        <!-- Anmeldung für alle -->
        <form class="signup-form" @submit.prevent="submitSignup">
          <h3>Anmelden</h3>
          <div class="signup-fields">
            <input v-model="signupForm.name" :placeholder="cfg.hasRealms ? 'Name-Realm' : 'Name, z. B. Ayu Oli'" />
            <select v-model="signupForm.main" aria-label="Rolle 1">
              <option v-for="o in roleOptions" :key="o.value" :value="o.value">Rolle 1: {{ o.label }}</option>
            </select>
            <select v-model="signupForm.alt" aria-label="Rolle 2">
              <option value="">Rolle 2: keine</option>
              <option v-for="o in roleOptions" :key="o.value" :value="o.value" :disabled="o.value === signupForm.main">
                Rolle 2: {{ o.label }}
              </option>
            </select>
            <button type="submit" :disabled="signupForm.busy">{{ signupForm.busy ? 'Suche …' : 'Anmelden' }}</button>
          </div>
          <p class="msg-slot" :class="signupForm.error ? 'error' : 'success'">{{ signupForm.error || signupForm.done }}</p>
        </form>

        <div class="columns-section">
        <div class="columns">
          <div
            v-for="role in ROLES"
            :key="role"
            class="column"
            :class="{ 'drop-active': ui.admin && overRole === role }"
            :data-role="role"
            @dragover.prevent="ui.admin && (overRole = role)"
            @dragleave="overRole = null"
            @drop.prevent="ui.admin && dropOnColumn(role)"
          >
            <!-- Kopf bleibt beim Scrollen oben: Titel, Trennlinie, Hinzufügen, Trennlinie -->
            <div class="column-head">
              <h3 class="col-title">
                {{ ROLE_LABELS[role] }}
                <RoleIcon :role="role" />
                <small class="muted">{{ selected.slots[role].length }}</small>
              </h3>

              <form v-if="ui.admin" class="form slot-form" @submit.prevent="addToSlot(role)">
                <input v-model="drafts[role].input" :placeholder="cfg.hasRealms ? 'Name-Realm' : 'Name'" />
                <button type="submit" :disabled="drafts[role].busy">{{ drafts[role].busy ? 'Suche …' : 'Hinzufügen' }}</button>
              </form>
            </div>

            <div
              v-for="(c, i) in selected.slots[role]"
              :key="`${c.name}-${c.realm}-${i}`"
              class="slot-item"
              :class="{ dragging: dragging?.kind === 'slot' && dragging.role === role && dragging.index === i }"
              :draggable="ui.admin"
              @dragstart="startDrag($event, { kind: 'slot', role, index: i })"
              @dragend="endDrag"
              @dragover.prevent.stop="ui.admin && (overRole = role)"
              @drop.prevent.stop="ui.admin && dropOnCard(role, i)"
            >
              <CharacterCard
                :character="c"
                :version="version"
                :removable="ui.admin"
                @remove="removeSlotEntry(role, i)"
              />
            </div>
          </div>
        </div>
        <p class="error msg-slot">{{ kaderError }}</p>
        </div>

        <!-- Warteliste: Charakter | Rolle 1 | Rolle 2 -->
        <section
          class="waitlist"
          @dragover.prevent
          @drop.prevent="ui.admin && dropOnWaitlist()"
        >
          <h3>Warteliste <small class="muted">{{ selected.signups.length }}</small></h3>
          <p v-if="selected.signups.length === 0" class="muted small">Noch niemand angemeldet.</p>
          <table v-else>
            <thead>
              <tr>
                <th>Charakter</th>
                <th>Rolle 1</th>
                <th>Rolle 2</th>
                <th v-if="ui.admin"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="s in selected.signups"
                :key="s.id"
                :draggable="ui.admin"
                :class="{ dragging: dragging?.kind === 'signup' && dragging.id === s.id }"
                @dragstart="startDrag($event, { kind: 'signup', id: s.id })"
                @dragend="endDrag"
              >
                <td>
                  <span class="wl-name">
                    <img v-if="classIconUrl(s.character.className)" class="class-icon" :src="classIconUrl(s.character.className)!" :alt="s.character.className" :title="s.character.className" />
                    <span :style="{ color: classColor(s.character.className) }">{{ s.character.name }}</span>
                    <small v-if="s.character.realm" class="muted">· {{ s.character.realm }}</small>
                  </span>
                </td>
                <td><RoleIcon :role="s.main" /></td>
                <td>
                  <RoleIcon v-if="s.alt" :role="s.alt" />
                  <span v-else class="muted">–</span>
                </td>
                <td v-if="ui.admin" class="num">
                  <button class="icon-btn" title="Von der Warteliste entfernen" @click="removeSignupEntry(s.id)">×</button>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="ui.admin" class="muted small hint">Zum Übernehmen in eine Spalte ziehen.</p>
        </section>

      </div>

      <div v-else class="panel muted">Wähle links ein Event aus.</div>
    </div>
  </section>
</template>
