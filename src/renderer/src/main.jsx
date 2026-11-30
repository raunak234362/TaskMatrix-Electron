import './assets/main.css'

import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import { Provider } from 'react-redux'
import store from './store/store'
import routes from './routes/routes'
import { checkBackendHealth } from './api/backendConfig'
import { hydrateAuthSession } from './utils/authSession'
import platform from './platform'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

hydrateAuthSession()

if (!platform.isElectron && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration skipped:', err)
    })
  })
}

const router = createHashRouter(routes)

// Call backend health check before rendering
checkBackendHealth().finally(() => {
  createRoot(document.getElementById('root')).render(
    <>
      <Provider store={store}>
        <RouterProvider router={router} />
        <ToastContainer position="top-right" autoClose={5000} newestOnTop style={{ zIndex: 99999 }} />
      </Provider>
    </>
  )
})
