import Anthropic from '@anthropic-ai/sdk'
import type { AgentInput, AgentResponse } from '../../shared/schema'

const ENTITY_EXTRACTION_TOOL: Anthropic.Tool = {
  name:        'extract_financial_entity',
  description: 'Extract a financial entity from natural language. Set missing fields to null.',
  input_schema: {
    type: 'object',
    properties: {
      entityType: {
        type:        'string',
        enum:        ['transaction', 'bank_account', 'investment', 'asset', 'goal', 'group_expense'],
        description: 'The type of financial entity being added or modified',
      },
      amount:      { type: 'number',  description: 'Monetary amount (null if not mentioned)' },
      currency:    { type: 'string',  description: 'ISO currency code, default EUR' },
      merchant:    { type: 'string',  description: 'Merchant or payee name for transactions' },
      description: { type: 'string',  description: 'Free-text description of the entity' },
      date:        { type: 'string',  description: 'Date in YYYY-MM-DD format (null if not mentioned)' },
      category:    { type: 'string',  description: 'Category name for the entity' },
      name:        { type: 'string',  description: 'Name for goals, assets, or accounts' },
    },
    required: ['entityType'],
  },
}

interface ExtractedEntity {
  entityType:  string
  amount?:     number | null
  currency?:   string | null
  merchant?:   string | null
  description?: string | null
  date?:       string | null
  category?:   string | null
  name?:       string | null
}

export interface AgentServiceInterface {
  process(input: AgentInput): Promise<AgentResponse>
}

export class AgentService implements AgentServiceInterface {
  private readonly client: Anthropic

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey })
  }

  async process(input: AgentInput): Promise<AgentResponse> {
    // Step 1: Extract entities via tool use
    let entity: ExtractedEntity
    try {
      const extraction = await this.client.messages.create({
        model:      'claude-sonnet-4-6',
        max_tokens: 1024,
        system:     'Extract financial entities from natural language. If information is missing, set the field to null.',
        messages:   [{ role: 'user', content: `${input.action} ${input.entityType}: ${input.userInput}` }],
        tools:      [ENTITY_EXTRACTION_TOOL],
        tool_choice: { type: 'tool', name: 'extract_financial_entity' },
      })

      const toolUse = extraction.content.find((b) => b.type === 'tool_use')
      if (!toolUse || toolUse.type !== 'tool_use') {
        return { type: 'error', message: 'Entity extraction produced no tool call.' }
      }
      entity = toolUse.input as ExtractedEntity
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { type: 'error', message: `Extraction failed: ${msg}` }
    }

    // Step 2: Check for required missing fields
    const missing: string[] = []
    if (entity.entityType === 'transaction') {
      if (!entity.amount)   missing.push('amount')
      if (!entity.merchant) missing.push('merchant')
    }
    if (missing.length > 0) {
      return {
        type:    'clarification_needed',
        message: `Please provide the missing details: ${missing.join(', ')}.`,
        missing,
      }
    }

    // Step 3: Generate advice via second Claude call
    let advice = ''
    try {
      const adviceResp = await this.client.messages.create({
        model:     'claude-sonnet-4-6',
        max_tokens: 512,
        system:    'You are a personal finance assistant. Provide brief, actionable advice (2-3 sentences).',
        messages:  [{
          role:    'user',
          content: `The user is adding a ${entity.entityType}: ${JSON.stringify(entity)}. Any advice?`,
        }],
      })
      const textBlock = adviceResp.content.find((b) => b.type === 'text')
      advice = textBlock && textBlock.type === 'text' ? textBlock.text : ''
    } catch {
      // Advice is optional — don't fail the whole operation
    }

    return {
      type:    'success',
      message: advice || `${input.action} recorded successfully.`,
      data:    entity,
    }
  }
}

export class MockAgentService implements AgentServiceInterface {
  async process(input: AgentInput): Promise<AgentResponse> {
    return {
      type:    'success',
      message: `[Mock] ${input.action} operation noted for ${input.entityType}. Real AI responses require an Anthropic API key.`,
      data:    { entityType: input.entityType, userInput: input.userInput },
    }
  }
}
