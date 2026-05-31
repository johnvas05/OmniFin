import { create } from 'zustand'
import type { AgentResponse } from '@shared/schema'

// Holds the AI-agent conversation + wizard state so it survives tab switches
// (the Agent page unmounts on navigation). Session-scoped: resets on app close.

export type AgentAction = 'ADD' | 'DELETE' | 'ADVICE' | 'CASH'
export type AgentStep   = 'action' | 'entity' | 'input' | 'asset' | 'processing' | 'result'

export interface AgentEntityType {
  value: string
  label: string
  icon:  string
}

// An existing asset the user can request advice on (investment or non-liquid).
export interface AdvisableAsset {
  assetKind: 'investment' | 'non_liquid'
  id:        string
  label:     string
  sub:       string
  icon:      string
}

export interface HistoryEntry {
  role:     'user' | 'agent'
  content:  string
  data?:    unknown
  type?:    AgentResponse['type']
}

interface AgentState {
  step:           AgentStep
  action:         AgentAction | null
  selectedEntity: AgentEntityType | null
  selectedAsset:  AdvisableAsset | null
  userInput:      string
  history:        HistoryEntry[]
  lastResponse:   AgentResponse | null
  isProcessing:   boolean

  setStep:           (step: AgentStep) => void
  setAction:         (action: AgentAction | null) => void
  setSelectedEntity: (e: AgentEntityType | null) => void
  setSelectedAsset:  (a: AdvisableAsset | null) => void
  setUserInput:      (v: string) => void
  setHistory:        (h: HistoryEntry[] | ((prev: HistoryEntry[]) => HistoryEntry[])) => void
  setLastResponse:   (r: AgentResponse | null) => void
  setIsProcessing:   (v: boolean) => void
  resetWizard:       () => void   // resets the wizard but keeps the chat history
}

const initialWizard = {
  step:           'action' as AgentStep,
  action:         null as AgentAction | null,
  selectedEntity: null as AgentEntityType | null,
  selectedAsset:  null as AdvisableAsset | null,
  userInput:      '',
  lastResponse:   null as AgentResponse | null,
  isProcessing:   false,
}

export const useAgentStore = create<AgentState>((set) => ({
  ...initialWizard,
  history: [],
  setStep:           (step)           => set({ step }),
  setAction:         (action)         => set({ action }),
  setSelectedEntity: (selectedEntity) => set({ selectedEntity }),
  setSelectedAsset:  (selectedAsset)  => set({ selectedAsset }),
  setUserInput:      (userInput)      => set({ userInput }),
  setHistory:        (h)              => set((s) => ({ history: typeof h === 'function' ? h(s.history) : h })),
  setLastResponse:   (lastResponse)   => set({ lastResponse }),
  setIsProcessing:   (isProcessing)   => set({ isProcessing }),
  resetWizard:       ()               => set({ ...initialWizard }),
}))
