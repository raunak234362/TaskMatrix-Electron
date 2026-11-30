import { createElectronAdapter } from './electronAdapter'
import { createWebAdapter } from './webAdapter'

const isElectronRuntime =
  typeof window !== 'undefined' &&
  Boolean(window.api || window.electronAPI || window.electron)

const platform = isElectronRuntime ? createElectronAdapter() : createWebAdapter()

export default platform
export { isElectronRuntime }
