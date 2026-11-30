const noop = () => {}
const noopUnsubscribe = () => noop

export function triggerBlobDownload(blob, filename = 'download') {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || 'download'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => {
    window.URL.revokeObjectURL(url)
  }, 60000)
}

export function createElectronAdapter() {
  return {
    isElectron: true,
    isWeb: false,
    isIOS: false,

    getOSUser: async () => {
      if (window.api?.getOSUser) {
        return window.api.getOSUser()
      }
      return ''
    },

    getVersions: () => window.api?.getVersions?.() ?? {},

    onSystemLocked: (callback) => {
      if (window.api?.onSystemLocked) {
        return window.api.onSystemLocked(callback)
      }
      return noopUnsubscribe()
    },

    openExternal: (url) => {
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    },

    notifications: {
      requestPermission: async () => {
        if (typeof window !== 'undefined' && 'Notification' in window) {
          try {
            return await Notification.requestPermission()
          } catch {
            return 'denied'
          }
        }
        return 'unsupported'
      },
      show: async ({ title, body }) => {
        if (window.api?.showNotification) {
          return window.api.showNotification({ title, body })
        }
        return { success: false, reason: 'unavailable' }
      }
    },

    files: {
      preOpenWindow: () => null,
      open: async ({ blob, url }) => {
        const targetUrl = blob ? window.URL.createObjectURL(blob) : url
        if (!targetUrl) return { success: false, error: 'Missing file URL' }
        window.open(targetUrl, '_blank', 'noopener,noreferrer')
        if (blob) {
          setTimeout(() => window.URL.revokeObjectURL(targetUrl), 60000)
        }
        return { success: true }
      },
      save: async ({ blob, filename }) => {
        if (!blob) return { success: false, error: 'Missing file blob' }
        triggerBlobDownload(blob, filename)
        return { success: true }
      },
      exportInvoicePdf: window.api?.exportInvoicePdf
        ? (options) => window.api.exportInvoicePdf(options)
        : null
    },

    updater: {
      isSupported: true,
      getStatus: () =>
        window.api?.getUpdateStatus?.() ?? Promise.resolve({ status: 'unsupported' }),
      checkForUpdates: () =>
        window.api?.checkForUpdates?.() ?? Promise.resolve({ status: 'unsupported' }),
      downloadUpdate: () =>
        window.api?.downloadUpdate?.() ?? Promise.resolve({ status: 'unsupported' }),
      installUpdate: () => window.api?.installUpdate?.() ?? Promise.resolve(),
      onStatus: (callback) =>
        window.api?.onUpdateStatus?.(callback) ?? noopUnsubscribe()
    },

    window: {
      minimize: noop,
      maximize: noop,
      close: noop,
      startTaskTimer: (taskData) => window.electronAPI?.startTaskTimer?.(taskData),
      pauseTaskTimer: () => window.electronAPI?.pauseTaskTimer?.(),
      resumeTaskTimer: () => window.electronAPI?.resumeTaskTimer?.(),
      stopTaskTimer: () => window.electronAPI?.stopTaskTimer?.(),
      updateTaskTimer: (taskData) => window.electronAPI?.updateTaskTimer?.(taskData),
      onWidgetAction: (callback) =>
        window.electronAPI?.onWidgetAction?.(callback) ?? noopUnsubscribe(),
      onTimerCommand: noopUnsubscribe,
      emitWidgetAction: noop
    }
  }
}
