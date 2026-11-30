<script setup lang="ts">
import AdminToggle from './AdminToggle.vue'
</script>

<template>
  <footer class="app-footer">
    <div class="footer-inner">
      <span class="muted small">© Bunter Haufen · nicht offiziell, World of Warcraft ist eine Marke von Blizzard Entertainment</span>
      <AdminToggle />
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
.small {
  font-size: 0.8rem;
}
@media (max-width: 480px) {
  .footer-inner {
    padding: 0.9rem 16px;
  }
}
</style>
