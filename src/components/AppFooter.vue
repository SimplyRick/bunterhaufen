<script setup lang="ts">
import { ref } from 'vue'
import AdminToggle from './AdminToggle.vue'

const showImprint = ref(false)
</script>

<template>
  <footer class="app-footer">
    <div class="footer-inner">
      <span class="muted small">Copyright © Bunter Haufen. All rights reserved.</span>
      <div class="footer-links">
        <button type="button" class="link small" @click="showImprint = true">Impressum</button>
        <AdminToggle />
      </div>
    </div>

    <div v-if="showImprint" class="imprint-overlay" @click.self="showImprint = false">
      <div class="imprint-box" role="dialog" aria-modal="true" aria-labelledby="imprint-title">
        <h2 id="imprint-title">Impressum</h2>
        <p>
          Kontakt: simplyrick<br />
          E-Mail: simplyrick.tv@proton.me
        </p>
        <p class="muted small">
          Nicht offiziell. World of Warcraft ist eine Marke von Blizzard Entertainment.
        </p>
        <button type="button" class="link" @click="showImprint = false">Schließen</button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  border-top: 1px solid var(--border);
  margin-top: auto;
}
.footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0.9rem 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.footer-links {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.link {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
}
.small {
  font-size: 0.8rem;
}
.imprint-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 1000;
}
.imprint-box {
  background: var(--bg, #1b1b1b);
  color: inherit;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 420px;
  width: 100%;
}
.imprint-box h2 {
  margin-top: 0;
  font-size: 1.2rem;
}
@media (max-width: 480px) {
  .footer-inner {
    padding: 0.9rem 16px;
  }
}
</style>
