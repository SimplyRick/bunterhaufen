<script setup lang="ts">
import { computed } from 'vue'
import type { Streamer } from '../types'

const props = defineProps<{
  streamer: Streamer
  /** Admin-Modus: zeigt den Entfernen-Button */
  admin: boolean
}>()

defineEmits<{ remove: [] }>()

const initials = computed(() =>
  props.streamer.displayName
    .split(/\s+/)
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase(),
)

// twitch.tv/name statt der vollen URL anzeigen
const shortUrl = computed(() => props.streamer.url.replace(/^https?:\/\/(www\.)?/, ''))
</script>

<template>
  <article class="streamer-card" :class="{ 'is-live': streamer.live === true }">
    <img
      v-if="streamer.profileImageUrl"
      class="avatar"
      :src="streamer.profileImageUrl"
      :alt="`Profilbild von ${streamer.displayName}`"
      loading="lazy"
      referrerpolicy="no-referrer"
    />
    <div v-else class="avatar avatar-fallback" aria-hidden="true">{{ initials }}</div>

    <div class="streamer-info">
      <div class="streamer-title">
        <strong>{{ streamer.displayName }}</strong>
      </div>
      <p v-if="streamer.bio" class="bio">{{ streamer.bio }}</p>
      <a class="streamer-url" :href="streamer.url" target="_blank" rel="noopener">{{ shortUrl }} ↗</a>
    </div>

    <div class="streamer-side">
      <span v-if="streamer.live === true" class="live-badge">● LIVE</span>
      <span v-else-if="streamer.live === false" class="offline-badge">offline</span>
      <button v-if="admin" class="danger small-btn" @click="$emit('remove')">Entfernen</button>
    </div>
  </article>
</template>

<style scoped>
.streamer-card {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  width: 100%;
  padding: 1rem 1.1rem;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.streamer-card.is-live {
  border-color: #e53935;
  box-shadow: 0 0 0 1px #e53935 inset;
}
.avatar {
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--panel-2);
}
.avatar-fallback {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  color: #0d0f14;
  font-weight: 700;
}
.streamer-info {
  flex: 1 1 260px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.streamer-title {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.streamer-url {
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}
.bio {
  margin: 0;
  color: var(--text);
  opacity: 0.85;
  line-height: 1.45;
}
.streamer-side {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-left: auto;
}
.live-badge {
  background: #e53935;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  white-space: nowrap;
}
.offline-badge {
  font-size: 0.75rem;
  color: var(--muted);
  border: 1px solid var(--border);
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  white-space: nowrap;
}
</style>
