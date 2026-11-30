import { triggerBlobDownload } from './electronAdapter'

const noop = () => {}
const noopUnsubscribe = () => noop

function detectIOS() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

const widgetActionListeners = new Set()
const timerCommandListeners = new Set()

function emitTimerCommand(payload) {
  timerCommandListeners.forEach((listener) => {
    try {
      listener(payload)
    } catch (error) {
      console.error('Web timer command listener failed:', error)
    }
  })
}

export function createWebAdapter() {
  const isIOS = detectIOS()

  return {
    isElectron: false,
    isWeb: true,
    isIOS,

    getOSUser: async () => '',

    getVersions: () => ({}),

    onSystemLocked: () => noopUnsubscribe(),

    openExternal: (url) => {
      if (url && typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    },

    notifications: {
      requestPermission: async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
          return 'unsupported'
        }
        try {
          if (Notification.permission === 'default') {
            return await Notification.requestPermission()
          }
          return Notification.permission
        } catch {
          return 'denied'
        }
      },
      show: async ({ title, body }) => {
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(title || 'TaskMatrix', { body: body || '' })
            return { success: true, mode: 'web-notification' }
          } catch {
            // Standalone iOS/Safari contexts may restrict direct Notification construction
          }
        }
        return { success: true, mode: 'toast-fallback' }
      }
    },

    files: {
      // Open a blank tab synchronously during the user click so iPadOS Safari allows async file URLs
      preOpenWindow: () => {
        if (typeof window === 'undefined') return null
        try {
          const previewTab = window.open('about:blank', '_blank')
          if (previewTab) {
            previewTab.opener = null
            previewTab.document.title = 'Loading file…'
            previewTab.document.body.innerHTML =
              '<p style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:24px;color:#374151">Preparing file preview…</p>'
          }
          return previewTab
        } catch {
          return null
        }
      },
      open: async ({ blob, url, preOpenedWindow, filename }) => {
        const targetUrl = blob ? window.URL.createObjectURL(blob) : url
        if (!targetUrl) {
          if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close()
          return { success: false, error: 'Missing file URL' }
        }

        try {
          if (preOpenedWindow && !preOpenedWindow.closed) {
            preOpenedWindow.location.href = targetUrl
          } else {
            const opened = window.open(targetUrl, '_blank', 'noopener,noreferrer')
            if (!opened && blob) {
              // Safari popup fallback: trigger direct blob download/view
              triggerBlobDownload(blob, filename || 'document')
            }
          }
          return { success: true }
        } finally {
          if (blob) {
            setTimeout(() => window.URL.revokeObjectURL(targetUrl), 60000)
          }
        }
      },
      save: async ({ blob, filename }) => {
        if (!blob) return { success: false, error: 'Missing file blob' }
        triggerBlobDownload(blob, filename)
        return { success: true }
      },
      exportInvoicePdf: null
    },

    updater: {
      isSupported: false,
      getStatus: async () => ({ status: 'unsupported' }),
      checkForUpdates: async () => ({ status: 'unsupported' }),
      downloadUpdate: async () => ({ status: 'unsupported' }),
      installUpdate: async () => {},
      onStatus: () => noopUnsubscribe()
    },

    window: {
      minimize: noop,
      maximize: noop,
      close: noop,
      startTaskTimer: (taskData) => emitTimerCommand({ type: 'start', taskData }),
      pauseTaskTimer: () => emitTimerCommand({ type: 'pause' }),
      resumeTaskTimer: () => emitTimerCommand({ type: 'resume' }),
      stopTaskTimer: () => emitTimerCommand({ type: 'stop' }),
      updateTaskTimer: (taskData) => emitTimerCommand({ type: 'update', taskData }),
      onWidgetAction: (callback) => {
        if (typeof callback !== 'function') return noopUnsubscribe()
        widgetActionListeners.add(callback)
        return () => widgetActionListeners.delete(callback)
      },
      onTimerCommand: (callback) => {
        if (typeof callback !== 'function') return noopUnsubscribe()
        timerCommandListeners.add(callback)
        return () => timerCommandListeners.delete(callback)
      },
      emitWidgetAction: (payload) => {
        widgetActionListeners.forEach((listener) => {
          try {
            listener(payload)
          } catch (error) {
            console.error('Web widget action listener failed:', error)
          }
        })
      }
    }
  }
}
