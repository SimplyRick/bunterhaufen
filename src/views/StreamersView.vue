<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { DATA } from '../data'
import { fetchLive, liveCheckEnabled } from '../lib/twitch'
import StreamerCard from '../components/StreamerCard.vue'
import type { GameVersion, Streamer } from '../types'

const route = useRoute()
const version = computed(() => route.params.version as GameVersion)
const streamers = computed(() => DATA[version.value].streamers)

const liveLogins = ref<Set<string>>(new Set())
const error = ref('')

const twitchLogins = computed(() =>
  streamers.value.filter((s) => s.platform === 'twitch' && s.twitchLogin).map((s) => s.twitchLogin!.toLowerCase()),
)

async function refresh() {
  try {
    liveLogins.value = await fetchLive(twitchLogins.value)
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Live-Status konnte nicht geladen werden'
  }
}

function isLive(s: Streamer): boolean | null {
  if (!liveCheckEnabled || s.platform !== 'twitch' || !s.twitchLogin) return null
  return liveLogins.value.has(s.twitchLogin.toLowerCase())
}

// Live zuerst, danach alphabetisch
const sorted = computed(() =>
  [...streamers.value].sort((a, b) => {
    const la = isLive(a) ? 0 : 1
    const lb = isLive(b) ? 0 : 1
    return la - lb || a.name.localeCompare(b.name)
  }),
)

let timer: number | undefined
onMounted(() => {
  refresh()
  timer = window.setInterval(refresh, 60_000)
})
onUnmounted(() => clearInterval(timer))
watch(version, refresh)
</script>

<template>
  <section>
    <header class="page-head">
      <div>
        <h1>Streamer</h1>
        <p class="muted">Leute aus der Gilde, die live streamen.</p>
      </div>
    </header>

    <p v-if="!liveCheckEnabled" class="notice">
      Live-Status ist deaktiviert. Trage <code>VITE_TWITCH_CLIENT_ID</code> und
      <code>VITE_TWITCH_TOKEN</code> in einer <code>.env</code> ein (siehe <code>.env.example</code>).
    </p>
    <p v-else-if="error" class="error">{{ error }}</p>

    <p v-if="streamers.length === 0" class="muted">
      Noch keine Streamer eingetragen. Einträge gibt es in <code>src/data/{{ version }}.ts</code>.
    </p>

    <div class="grid">
      <StreamerCard v-for="s in sorted" :key="s.name" :streamer="s" :live="isLive(s)" />
    </div>
  </section>
</template>
