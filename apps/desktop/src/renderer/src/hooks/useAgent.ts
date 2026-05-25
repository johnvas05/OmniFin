import { useAgentStore, type ChatMessage } from '../stores/agentStore'
import type { AgentInput } from '@shared/schema'

export function useAgent() {
  const { messages, isThinking, addMessage, setThinking, setResult } = useAgentStore()

  const send = async (input: AgentInput): Promise<void> => {
    const userMsg: ChatMessage = {
      id:        `u-${Date.now()}`,
      role:      'user',
      content:   `[${input.action}] ${input.entityType}: ${input.userInput}`,
      timestamp: new Date(),
    }
    addMessage(userMsg)
    setThinking(true)

    try {
      const result = await window.api['agent:process'](input)
      setResult(input, result)
      const assistantMsg: ChatMessage = {
        id:        `a-${Date.now()}`,
        role:      'assistant',
        content:   result.message,
        timestamp: new Date(),
      }
      addMessage(assistantMsg)
    } catch (err) {
      const errMsg: ChatMessage = {
        id:        `err-${Date.now()}`,
        role:      'assistant',
        content:   `Error: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: new Date(),
      }
      addMessage(errMsg)
    } finally {
      setThinking(false)
    }
  }

  return { messages, isThinking, send }
}
