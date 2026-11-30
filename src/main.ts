import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import RosterView from './views/RosterView.vue'
import RaidsView from './views/RaidsView.vue'
import StreamersView from './views/StreamersView.vue'
import './style.css'

// Hash-Routing: funktioniert ohne Server-Konfiguration auf jedem Static Host
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/retail/roster' },
    { path: '/:version(retail|forever)', redirect: (to) => `/${to.params.version}/roster` },
    { path: '/:version(retail|forever)/roster', component: RosterView },
    { path: '/:version(retail|forever)/raids', component: RaidsView },
    { path: '/:version(retail|forever)/streamer', component: StreamersView },
    { path: '/:pathMatch(.*)*', redirect: '/retail/roster' },
  ],
})

createApp(App).use(router).mount('#app')
