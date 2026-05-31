import { z } from 'zod'

export const AgentInputSchema = z.object({
  action:     z.enum(['ADD', 'DELETE']),
  entityType: z.string().min(1),
  userInput:  z.string().min(1),
})

// UC7 — advice on a specific existing asset the user already owns.
export const AgentAdviceInputSchema = z.object({
  assetKind: z.enum(['investment', 'non_liquid']),
  assetId:   z.string().min(1),
  question:  z.string().optional(),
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

export const BulkCashInputSchema = z.object({
  userInput: z.string().min(1),
})

export type AgentInput = z.infer<typeof AgentInputSchema>
export type AgentAdviceInput = z.infer<typeof AgentAdviceInputSchema>
export type AgentResponse = z.infer<typeof AgentResponseSchema>
export type BulkCashInput = z.infer<typeof BulkCashInputSchema>
