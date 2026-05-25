import { z } from 'zod'

export const AgentInputSchema = z.object({
  action:     z.enum(['ADD', 'DELETE']),
  entityType: z.string().min(1),
  userInput:  z.string().min(1),
})

export const AgentResponseSchema = z.discriminatedUnion('type', [
  z.object({
    type:    z.literal('success'),
    message: z.string(),
    data:    z.unknown().optional(),
  }),
  z.object({
    type:    z.literal('clarification_needed'),
    message: z.string(),
    missing: z.array(z.string()),
  }),
  z.object({
    type:    z.literal('error'),
    message: z.string(),
  }),
])

export type AgentInput = z.infer<typeof AgentInputSchema>
export type AgentResponse = z.infer<typeof AgentResponseSchema>
