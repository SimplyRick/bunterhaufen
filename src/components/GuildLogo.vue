<script setup lang="ts">
import { ref, watch } from 'vue'
import type { GameVersion } from '../types'
import { fetchCrest, rgbaCss, type Crest } from '../lib/crest'

const props = defineProps<{ version: GameVersion }>()

const crest = ref<Crest | null>(null)

watch(
  () => props.version,
  async (version) => {
    crest.value = null
    try {
      const data = await fetchCrest(version)
      if (props.version === version) crest.value = data
    } catch {
      // Kein Wappen verfügbar → Fallback-Logo bleibt stehen
      crest.value = null
    }
  },
  { immediate: true },
)

function mask(url: string): Record<string, string> {
  const value = `url("${url}") center / contain no-repeat`
  return { mask: value, WebkitMask: value }
}
</script>

<template>
  <!-- Gildenwappen: Hintergrund und Emblem aus der Blizzard Crest-API, eingefärbt per CSS-Maske -->
  <div v-if="crest" class="tabard" aria-hidden="true">
    <div class="tabard-bg" :style="{ background: rgbaCss(crest.background.color) }"></div>
    <div
      class="tabard-emblem"
      :style="{ ...mask(crest.emblem.url), background: rgbaCss(crest.emblem.color) }"
    ></div>
  </div>

  <!-- Fallback, solange kein Wappen geladen ist -->
  <svg v-else class="guild-logo" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="logo-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="var(--accent)" />
        <stop offset="1" stop-color="var(--accent-2)" />
      </linearGradient>
    </defs>
    <path
      d="M32 3 L58 12 V32 C58 47 46 57 32 61 C18 57 6 47 6 32 V12 Z"
      fill="url(#logo-grad)"
      stroke="var(--accent)"
      stroke-width="2"
    />
    <path d="M32 14 L44 20 V32 C44 41 38 47 32 50 C26 47 20 41 20 32 V20 Z" fill="#0d0f14" opacity="0.85" />
    <text x="32" y="39" text-anchor="middle" font-size="20" font-weight="700" fill="var(--accent)" font-family="Georgia, serif">
      B
    </text>
  </svg>
</template>

<style scoped>
.guild-logo {
  width: 3.2rem;
  height: 3.2rem;
  flex-shrink: 0;
}
/* Rundes Abzeichen wie im Armory: farbige Scheibe mit Emblem */
.tabard {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  flex-shrink: 0;
}
.tabard-bg,
.tabard-emblem {
  position: absolute;
  inset: 0;
}
.tabard-bg {
  inset: 10%;
  border-radius: 50%;
  box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.35);
}
.tabard-emblem {
  inset: 26%;
  mask-size: contain;
  -webkit-mask-size: contain;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
  mask-position: center;
  -webkit-mask-position: center;
}
</style>
