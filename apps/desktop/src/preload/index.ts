import { contextBridge, ipcRenderer } from 'electron'
import type { IpcAPI } from '../shared/ipc'

// Proxy that converts window.api['channel:name'](...args) → ipcRenderer.invoke
const api = new Proxy({} as { [K in keyof IpcAPI]: IpcAPI[K] }, {
  get: (_, channel: string) =>
    (...args: unknown[]) => ipcRenderer.invoke(channel, ...args),
})

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (err) {
    console.error('[preload]', err)
  }
} else {
  // @ts-expect-error non-isolated context (dev only)
  window.api = api
}
