<script setup lang="ts">
import { ref } from 'vue'
import { startAdminSession } from '../stores/raids'

const emit = defineEmits<{ close: [] }>()

const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  if (!password.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('./api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value }),
    })
    const json = (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; token?: string }
    if (res.ok && json.ok && json.token) {
      startAdminSession(json.token)
      password.value = ''
      emit('close')
    } else {
      error.value = res.status === 503 ? 'Admin-Passwort ist auf dem Server nicht gesetzt' : 'Falsches Passwort'
    }
  } catch {
    error.value = 'Server nicht erreichbar'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="dialog-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title" @submit.prevent="submit">
      <h2 id="admin-dialog-title">Admin-Modus</h2>
      <p class="muted small">Bitte Admin-Passwort eingeben.</p>
      <input v-model="password" type="password" autocomplete="current-password" placeholder="Passwort" autofocus />
      <p v-if="error" class="error">{{ error }}</p>
      <div class="dialog-actions">
        <button type="button" @click="emit('close')">Abbrechen</button>
        <button type="submit" class="btn" :disabled="busy || !password">{{ busy ? 'Prüfe …' : 'Aktivieren' }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.6);
  display: grid;
  place-items: center;
  padding: 16px;
}
.dialog {
  width: 100%;
  max-width: 360px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.dialog h2 {
  margin: 0;
}
.dialog p {
  margin: 0;
}
.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
