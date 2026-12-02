<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import GuildLogo from './components/GuildLogo.vue'
import AppFooter from './components/AppFooter.vue'
import { VERSIONS, VERSION_IDS } from './config/versions'
import { deriveAccents, fetchCrest } from './lib/crest'
import { initAdmin } from './stores/raids'
import type { GameVersion } from './types'

const route = useRoute()
// Gespeicherte Admin-Sitzung beim Start prüfen
initAdmin()

// Beim ersten Render ist die Version evtl. noch nicht gesetzt (Redirect läuft noch) → Fallback
const version = computed<GameVersion>(() => {
  const v = route.params.version as string | undefined
  return v && v in VERSIONS ? (v as GameVersion) : 'retail'
})
const cfg = computed(() => VERSIONS[version.value])
// Pfad: /retail/roster → "roster"
const section = computed(() => route.path.split('/')[2] || 'roster')

const sections = [
  { key: 'roster', label: 'Gildenroster' },
  { key: 'raids', label: 'Events' },
  { key: 'polls', label: 'Umfragen' },
  // TODO: Streamer-Reiter wieder aktivieren, sobald StreamersView ausgebaut ist
  // { key: 'streamer', label: 'Streamer' },
]

// Akzentfarben aus dem Wappen der Gilde; bis es geladen ist, die Config-Farben
const crestAccents = ref<{ accent: string; accent2: string } | null>(null)
watch(
  version,
  async (v) => {
    crestAccents.value = null
    try {
      crestAccents.value = deriveAccents(await fetchCrest(v))
    } catch {
      crestAccents.value = null
    }
  },
  { immediate: true },
)

watchEffect(() => {
  const root = document.documentElement
  root.dataset.version = version.value
  root.style.setProperty('--accent', crestAccents.value?.accent ?? cfg.value.accent)
  root.style.setProperty('--accent-2', crestAccents.value?.accent2 ?? cfg.value.accentSecondary)
  document.title = `${cfg.value.guildName} · WoW: ${cfg.value.label}`
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="topbar-inner">
        <RouterLink :to="`/${version}/roster`" class="brand">
          <GuildLogo :version="version" />
          <div class="brand-text">
            <strong>{{ cfg.guildName }}</strong>
            <small>WoW: {{ cfg.label }}</small>
          </div>
        </RouterLink>

        <nav class="section-nav" aria-label="Bereiche">
          <RouterLink
            v-for="s in sections"
            :key="s.key"
            :to="`/${version}/${s.key}`"
            :class="{ active: s.key === section }"
          >
            {{ s.label }}
          </RouterLink>
        </nav>

        <nav class="version-tabs" aria-label="Spielversion">
          <RouterLink
            v-for="v in VERSION_IDS"
            :key="v"
            :to="`/${v}/${section}`"
            class="badge"
            :class="{ active: v === version }"
            :style="{ '--badge': v === version ? 'var(--accent)' : VERSIONS[v].accent }"
          >
            WoW: {{ VERSIONS[v].label }}
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="content">
      <RouterView />
    </main>

    <AppFooter />
  </div>
</template>
