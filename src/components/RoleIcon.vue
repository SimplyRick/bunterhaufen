<script setup lang="ts">
import { computed } from 'vue'
import type { Role } from '../types'
import { ROLE_LABELS } from '../config/wow'

const props = defineProps<{ role: Role }>()

// Eigene, einfache Symbole (kein Blizzard-Artwork): Schild, Kreuz, gekreuzte Klingen
const paths: Record<Role, string> = {
  tank: 'M12 2 L20 5 V11 C20 16 16.5 20.5 12 22 C7.5 20.5 4 16 4 11 V5 Z',
  healer: 'M10 3 H14 V10 H21 V14 H14 V21 H10 V14 H3 V10 H10 Z',
  dps: 'M4 4 L13 13 M20 4 L11 13 M9 15 L5 19 M15 15 L19 19',
}

const colors: Record<Role, string> = {
  tank: '#4a9eff',
  healer: '#4cd964',
  dps: '#ff6b6b',
}

const label = computed(() => ROLE_LABELS[props.role])
</script>

<template>
  <svg
    class="role-icon"
    viewBox="0 0 24 24"
    role="img"
    :aria-label="label"
    :style="{ '--role-color': colors[role] }"
  >
    <title>{{ label }}</title>
    <path :d="paths[role]" />
  </svg>
</template>

<style scoped>
.role-icon {
  width: 20px;
  height: 20px;
  display: inline-block;
  vertical-align: middle;
  fill: none;
  stroke: var(--role-color);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.role-icon path {
  fill: none;
}
/* Schild und Kreuz gefüllt, Klingen nur Linien */
.role-icon path[d^='M12 2'],
.role-icon path[d^='M10 3'] {
  fill: var(--role-color);
  fill-opacity: 0.25;
}
</style>
