import type { IpcAPI } from '../shared/ipc'

declare global {
  interface Window {
    api: { [K in keyof IpcAPI]: IpcAPI[K] }
  }
}
