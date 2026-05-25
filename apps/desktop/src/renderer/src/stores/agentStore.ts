import { create } from 'zustand'
import type { AgentInput, AgentResponse } from '@shared/schema'

export interface ChatMessage {
  id:        string
  role:      'user' | 'assistant'
  content:   string
  timestamp: Date
}

interface AgentState {
  messages:   ChatMessage[]
  isThinking: boolean
  lastInput:  AgentInput | null
  lastResult: AgentResponse | null
  addMessage:  (msg: ChatMessage) => void
  setThinking: (thinking: boolean) => void
  setResult:   (input: AgentInput, result: AgentResponse) => void
  clearHistory: () => void
}

export const useAgentStore = create<AgentState>((set) => ({
  messages:   [],
  isThinking: false,
  lastInput:  null,
  lastResult: null,
  addMessage:  (msg)            => set((s) => ({ messages: [...s.messages, msg] })),
  setThinking: (isThinking)     => set({ isThinking }),
  setResult:   (input, result)  => set({ lastInput: input, lastResult: result }),
  clearHistory: ()              => set({ messages: [], lastInput: null, lastResult: null }),
}))
