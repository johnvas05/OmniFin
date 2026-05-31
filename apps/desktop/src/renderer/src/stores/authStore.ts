import { create } from 'zustand'
import type { User } from '../../../shared/schema'

interface AuthState {
  user:       User | null
  isChecking: boolean

  checkAuth: () => Promise<void>
  login:     (email: string, password: string) => Promise<string | null>
  register:  (name: string, email: string, password: string) => Promise<string | null>
  logout:    () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user:       null,
  isChecking: true,

  checkAuth: async () => {
    set({ isChecking: true })
    try {
      const user = await window.api['auth:currentUser']()
      set({ user, isChecking: false })
    } catch {
      set({ user: null, isChecking: false })
    }
  },

  login: async (email: string, password: string): Promise<string | null> => {
    const result = await window.api['auth:login'](email, password)
    if (result.ok) {
      set({ user: result.user })
      return null
    }
    return result.error
  },

  register: async (name: string, email: string, password: string): Promise<string | null> => {
    const result = await window.api['auth:register'](name, email, password)
    if (result.ok) {
      set({ user: result.user })
      return null
    }
    return result.error
  },

  logout: async () => {
    await window.api['auth:logout']()
    set({ user: null })
  },
}))
