<script setup lang="ts">
import { computed } from 'vue'
import type { Character, GameVersion } from '../types'
import { VERSIONS } from '../config/versions'
import { CLASS_COLORS, classIconUrl } from '../config/wow'
import { characterUrl } from '../lib/armory'

const props = defineProps<{
  character: Character
  version: GameVersion
  removable?: boolean
}>()

defineEmits<{ remove: [] }>()

const url = computed(() => characterUrl(VERSIONS[props.version], props.character))
const color = computed(() => CLASS_COLORS[props.character.className])
</script>

<template>
  <article class="char-card" :style="{ '--cls': color }">
    <img v-if="classIconUrl(character.className)" class="class-icon" :src="classIconUrl(character.className)!" :alt="character.className" :title="character.className" />
    <div class="char-info">
      <strong class="char-name">{{ character.name }}</strong>
      <small class="muted">{{ character.realm }}</small>
    </div>
    <a v-if="url" class="armory-link" :href="url" target="_blank" rel="noopener">Armory ↗</a>
    <button v-if="removable" class="icon-btn" title="Entfernen" @click="$emit('remove')">×</button>
  </article>
</template>

<style scoped>
.char-card {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-left: 3px solid var(--cls);
  border-radius: 8px;
}
.class-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  flex-shrink: 0;
}
.char-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.char-name {
  color: var(--cls);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.armory-link {
  font-size: 0.8rem;
  color: var(--accent);
  text-decoration: none;
  white-space: nowrap;
}
.armory-link:hover {
  text-decoration: underline;
}
</style>
