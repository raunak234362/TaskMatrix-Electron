import platform from '../platform'

export const AUTH_MIRROR_KEYS = [
  'token',
  'userId',
  'username',
  'firstName',
  'lastName',
  'userRole',
  'designation',
  'fabricatorID'
]

const MIRROR_KEY_SET = new Set(AUTH_MIRROR_KEYS)

const canUseWebPersistence = () => !platform.isElectron && typeof window !== 'undefined'

export function hydrateAuthSession() {
  if (!canUseWebPersistence()) return
  try {
    AUTH_MIRROR_KEYS.forEach((key) => {
      if (!sessionStorage.getItem(key)) {
        const persisted = localStorage.getItem(key)
        if (persisted !== null) {
          sessionStorage.setItem(key, persisted)
        }
      }
    })
  } catch (error) {
    console.warn('Unable to hydrate persisted session:', error)
  }
}

export function getAuthSessionItem(key) {
  if (typeof window === 'undefined') return null
  try {
    const sessionValue = sessionStorage.getItem(key)
    if (sessionValue !== null) return sessionValue

    if (canUseWebPersistence() && MIRROR_KEY_SET.has(key)) {
      const persisted = localStorage.getItem(key)
      if (persisted !== null) {
        sessionStorage.setItem(key, persisted)
        return persisted
      }
    }
  } catch (error) {
    console.warn(`Unable to read session item "${key}":`, error)
  }
  return null
}

export function setAuthSessionItem(key, value) {
  if (typeof window === 'undefined') return
  const normalized = value === undefined || value === null ? '' : String(value)
  try {
    sessionStorage.setItem(key, normalized)
    if (canUseWebPersistence() && MIRROR_KEY_SET.has(key)) {
      localStorage.setItem(key, normalized)
    }
  } catch (error) {
    console.warn(`Unable to persist session item "${key}":`, error)
  }
}

export function removeAuthSessionItem(key) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(key)
    if (canUseWebPersistence() && MIRROR_KEY_SET.has(key)) {
      localStorage.removeItem(key)
    }
  } catch (error) {
    console.warn(`Unable to remove session item "${key}":`, error)
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.clear()
    if (canUseWebPersistence()) {
      AUTH_MIRROR_KEYS.forEach((key) => localStorage.removeItem(key))
    }
  } catch (error) {
    console.warn('Unable to clear session storage:', error)
  }
}
