import { createApp, watch } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import './assets/app.css'
import { useSupabaseAuth } from '@/composables/useSupabaseAuth'
import { initializeLocalTrainingScope, openFitnessDatabase } from './database'
import router from './router'

const app = createApp(App)

app.use(createPinia())
app.use(router)

async function mountApp(): Promise<void> {
  const { initialize, session } = useSupabaseAuth()
  await initialize()
  const accountId = session.value?.user.id
  initializeLocalTrainingScope(accountId)
  // Keep one immutable database per page, including in-flight offline writes.
  watch(() => session.value?.user.id, (nextAccountId) => {
    if (nextAccountId !== accountId) window.location.reload()
  }, { flush: 'sync' })
  void openFitnessDatabase().catch((error: unknown) => {
    console.error('无法打开本地数据库', error)
  })
  app.mount('#app')
}

void mountApp()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch((error: unknown) => {
        console.error('无法启用离线访问', error)
      })
  })
}
