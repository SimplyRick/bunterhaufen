import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base './' damit die Seite auch auf einfachem Static Hosting (Unterordner) läuft
export default defineConfig({
  plugins: [vue()],
  base: './',
  server: {
    // Roster-Daten kommen vom lokalen Server (node server/roster.mjs)
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
})
