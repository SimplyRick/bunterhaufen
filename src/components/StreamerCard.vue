<script setup lang="ts">
import { computed } from 'vue'
import type { Streamer } from '../types'

const props = defineProps<{
  streamer: Streamer
  /** true = live, false = offline, null = unbekannt (kein Live-Check) */
  live: boolean | null
}>()

const initials = computed(() =>
  props.streamer.name
    .split(/\s+/)
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase(),
)

const platformLabel = computed(() => ({ twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' })[props.streamer.platform])
</script>

<template>
  <article class="streamer-card" :class="{ 'is-live': live === true }">
    <div class="streamer-head">
      <div class="avatar">{{ initials }}</div>
      <div class="streamer-title">
        <strong>{{ streamer.name }}</strong>
        <small class="muted">{{ platformLabel }}</small>
      </div>
      <span v-if="live === true" class="live-badge">● LIVE</span>
      <span v-else-if="live === false" class="offline-badge">offline</span>
    </div>
    <p class="bio">{{ streamer.bio }}</p>
    <a class="btn" :href="streamer.url" target="_blank" rel="noopener">Zum Kanal ↗</a>
  </article>
</template>

<style scoped>
.streamer-card {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1.1rem;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.streamer-card.is-live {
  border-color: #e53935;
  box-shadow: 0 0 0 1px #e53935 inset;
}
.streamer-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.avatar {
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  color: #0d0f14;
  font-weight: 700;
  flex-shrink: 0;
}
.streamer-title {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.live-badge {
  background: #e53935;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}
.offline-badge {
  font-size: 0.75rem;
  color: var(--muted);
  border: 1px solid var(--border);
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}
.bio {
  margin: 0;
  color: var(--text);
  opacity: 0.85;
  line-height: 1.45;
  flex: 1;
}
</style>
