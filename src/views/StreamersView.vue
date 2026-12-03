<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import StreamerCard from '../components/StreamerCard.vue'
import { ui } from '../stores/raids'
import { addStreamer, loadStreamers, removeStreamer } from '../stores/streamers'
import type { GameVersion, Streamer } from '../types'

const route = useRoute()
const version = computed(() => route.params.version as GameVersion)

const list = ref<Streamer[]>([])
const configured = ref(true)
const loaded = ref(false)
const error = ref('')

function msg(e: unknown): string {
  return e instanceof Error ? e.message : 'Unbekannter Fehler'
}

async function refresh() {
  const v = version.value
  try {
    const res = await loadStreamers(v)
    if (v !== version.value) return // Version wurde inzwischen gewechselt
    list.value = res.streamers
    configured.value = res.configured
    error.value = ''
  } catch (e) {
    if (v === version.value) error.value = msg(e)
  } finally {
    loaded.value = true
  }
}

// Live zuerst, danach alphabetisch
const sorted = computed(() =>
  [...list.value].sort((a, b) => {
    const la = a.live === true ? 0 : 1
    const lb = b.live === true ? 0 : 1
    return la - lb || a.displayName.localeCompare(b.displayName)
  }),
)

// ---------- Admin: hinzufügen / entfernen ----------
const newLogin = ref('')
const formBusy = ref(false)
const formError = ref('')

async function submit() {
  const login = newLogin.value.trim()
  if (!login || formBusy.value) return
  formBusy.value = true
  formError.value = ''
  try {
    await addStreamer(version.value, login)
    newLogin.value = ''
    await refresh()
  } catch (e) {
    formError.value = msg(e)
  } finally {
    formBusy.value = false
  }
}

async function remove(s: Streamer) {
  if (!window.confirm(`${s.displayName} wirklich entfernen?`)) return
  try {
    await removeStreamer(version.value, s.id)
    await refresh()
  } catch (e) {
    error.value = msg(e)
  }
}

// Live-Status alle 60 Sekunden aktualisieren (der Server cached ohnehin)
let timer: number | undefined
onMounted(() => {
  refresh()
  timer = window.setInterval(refresh, 60_000)
})
onUnmounted(() => clearInterval(timer))
watch(version, () => {
  list.value = []
  loaded.value = false
  refresh()
})
</script>

<template>
  <section>
    <header class="page-head">
      <div>
        <h1>Streamer</h1>
        <p class="muted">Leute aus der Gilde, die auf Twitch streamen.</p>
      </div>
    </header>

    <form v-if="ui.admin" class="streamer-add" @submit.prevent="submit">
      <input
        v-model="newLogin"
        placeholder="Twitch-Name oder Link, z. B. twitch.tv/name"
        aria-label="Twitch-Name oder Link"
      />
      <button type="submit" class="btn" :disabled="formBusy || !newLogin.trim()">
        {{ formBusy ? 'Prüfe …' : 'Streamer hinzufügen' }}
      </button>
      <p v-if="formError" class="error">{{ formError }}</p>
    </form>

    <p v-if="loaded && !configured" class="notice">
      Twitch-Zugang fehlt auf dem Server. Trage <code>TWITCH_CLIENT_ID</code> und
      <code>TWITCH_CLIENT_SECRET</code> in der <code>.env</code> ein (siehe <code>.env.example</code>).
    </p>
    <p v-else-if="error" class="error">{{ error }}</p>

    <p v-if="loaded && list.length === 0 && !error" class="muted">Noch keine Streamer eingetragen.</p>

    <div class="streamer-list">
      <StreamerCard v-for="s in sorted" :key="s.id" :streamer="s" :admin="ui.admin" @remove="remove(s)" />
    </div>
  </section>
</template>

<style scoped>
.streamer-add {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 1rem;
}
.streamer-add input {
  flex: 1 1 260px;
  min-width: 0;
}
.streamer-add .error {
  flex-basis: 100%;
  margin: 0;
}
.streamer-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
