<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { VERSIONS } from '../config/versions'
import { CLASS_COLORS, classIconUrl } from '../config/wow'
import { characterUrl } from '../lib/armory'
import type { GameVersion, WowClass } from '../types'

interface Member {
  name: string
  realm: string | null
  level: number
  className: string
  rank: number
}

const route = useRoute()
const version = computed(() => route.params.version as GameVersion)
const cfg = computed(() => VERSIONS[version.value])

const members = ref<Member[]>([])
const fetchedAt = ref('')
const loading = ref(false)
const error = ref('')
const search = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch(`./api/roster?version=${version.value}`)
    const json = await res.json()
    if (!res.ok || json.error) throw new Error(json.error ?? `Fehler ${res.status}`)
    members.value = json.members
    fetchedAt.value = json.fetchedAt
  } catch (e) {
    members.value = []
    error.value = e instanceof Error ? e.message : 'Roster konnte nicht geladen werden'
  } finally {
    loading.value = false
  }
}

watch(version, load, { immediate: true })

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return members.value
    .filter((m) => !q || m.name.toLowerCase().includes(q) || m.className.toLowerCase().includes(q))
    .sort((a, b) => a.rank - b.rank || b.level - a.level || a.name.localeCompare(b.name))
})

function colorOf(name: string): string {
  return CLASS_COLORS[name as WowClass] ?? 'var(--text)'
}

function armoryLink(m: Member): string | null {
  return characterUrl(cfg.value, { name: m.name, realm: m.realm ?? undefined })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <section>
    <header class="page-head">
      <div>
        <h1>Gildenroster</h1>
        <p class="muted">
          WoW: {{ cfg.label }} · {{ members.length }} Mitglieder
          <span v-if="fetchedAt">· Stand {{ formatTime(fetchedAt) }}</span>
        </p>
      </div>
      <a class="btn" :href="cfg.guildUrl" target="_blank" rel="noopener">Im Armory öffnen ↗</a>
    </header>

    <p v-if="error" class="error">{{ error }}</p>
    <p v-else-if="loading" class="muted">Lade Roster …</p>

    <template v-else>
      <input v-model="search" class="search" type="search" placeholder="Name oder Klasse suchen" />

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Klasse</th>
              <th class="num">Level</th>
              <th class="num">Rang</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in filtered" :key="`${m.name}-${m.realm}`">
              <td>
                <a v-if="armoryLink(m)" :href="armoryLink(m)!" target="_blank" rel="noopener" :style="{ color: colorOf(m.className) }">
                  {{ m.name }}
                </a>
                <span v-else :style="{ color: colorOf(m.className) }">{{ m.name }}</span>
                <small v-if="m.realm" class="muted"> · {{ m.realm }}</small>
              </td>
              <td>
                <img v-if="classIconUrl(m.className)" class="class-icon" :src="classIconUrl(m.className)!" :alt="m.className" :title="m.className" loading="lazy" />
                <span v-else class="muted">{{ m.className }}</span>
              </td>
              <td class="num">{{ m.level }}</td>
              <td class="num">{{ m.rank }}</td>
            </tr>
            <tr v-if="filtered.length === 0">
              <td colspan="4" class="muted">Keine Treffer.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<style scoped>
.search {
  max-width: 320px;
  margin-bottom: 0.75rem;
}
.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--panel);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}
th,
td {
  padding: 0.55rem 0.8rem;
  text-align: left;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
th {
  color: var(--muted);
  font-weight: 600;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
tbody tr:hover {
  background: var(--panel-2);
}
.num {
  text-align: right;
}
.class-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  display: block;
}
td a {
  font-weight: 600;
  text-decoration: none;
}
td a:hover {
  text-decoration: underline;
}
</style>
