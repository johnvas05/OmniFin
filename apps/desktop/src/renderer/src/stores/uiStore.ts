import { create } from 'zustand'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id:      string
  message: string
  variant: ToastVariant
}

interface UiState {
  sidebarOpen: boolean
  toasts:      Toast[]
  toggleSidebar: () => void
  addToast:      (message: string, variant?: ToastVariant) => void
  removeToast:   (id: string) => void
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  toasts:      [],
  toggleSidebar: ()      => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  addToast: (message, variant = 'info') =>
    set((s) => ({
      toasts: [...s.toasts, { id: `t-${Date.now()}`, message, variant }],
    })),
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
