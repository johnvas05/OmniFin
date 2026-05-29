import '@testing-library/jest-dom'

// Default window.api stub — individual tests override specific methods
Object.defineProperty(window, 'api', {
  value: new Proxy({} as Record<string, () => Promise<unknown>>, {
    get: (target, key: string) =>
      key in target ? target[key] : vi.fn().mockResolvedValue(undefined),
  }),
  writable: true,
  configurable: true,
})
