<script setup lang="ts">
import { ref } from 'vue'
import AdminLoginDialog from './AdminLoginDialog.vue'
import { endAdminSession, ui } from '../stores/raids'

const showLogin = ref(false)

function toggle() {
  if (ui.admin) {
    endAdminSession()
  } else {
    showLogin.value = true
  }
}
</script>

<template>
  <div class="admin-toggle">
    <span v-if="ui.admin" class="admin-status">● Admin</span>
    <button class="admin-btn" :class="{ active: ui.admin }" @click="toggle">
      {{ ui.admin ? 'Admin beenden' : 'Admin' }}
    </button>
    <AdminLoginDialog v-if="showLogin" @close="showLogin = false" />
  </div>
</template>

<style scoped>
.admin-toggle {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0;
  flex-shrink: 0;
}
.admin-status {
  color: var(--accent);
  font-size: 0.8rem;
  white-space: nowrap;
}
.admin-btn {
  padding: 0.3rem 0.7rem;
  font-size: 0.8rem;
}
.admin-btn.active {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
