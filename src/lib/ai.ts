import 'server-only'
/**
 * MAGIXA AI — Unified AI Provider
 *
 * Uses Groq as the default provider.
 * Falls back to OpenAI if OPENAI_API_KEY is set.
 *
 * Groq production model:
 *  - openai/gpt-oss-120b → general chat, fast tasks, and structured responses
 *
 * Get a Groq API key at: https://console.groq.com
 */

import { createGroq } from '@ai-sdk/groq'
import { createOpenAI } from '@ai-sdk/openai'

const GROQ_MODEL = 'openai/gpt-oss-120b'

export function getModel(_task: 'chat' | 'fast' | 'structured' = 'chat') {
  void _task // The current provider uses one supported model for all task types.
  // Prefer OpenAI if key exists
  if (process.env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY })
    return openai('gpt-4o-mini')
  }

  // Use a currently supported Groq production model for all task types
  if (process.env.GROQ_API_KEY) {
    const groq = createGroq({ apiKey: process.env.GROQ_API_KEY })
    return groq(GROQ_MODEL)
  }

  return null
}

export function isAIConfigured(): boolean {
  return !!(process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY)
}

export function getProviderName(): string {
  if (process.env.OPENAI_API_KEY) return 'OpenAI GPT-4o-mini'
  if (process.env.GROQ_API_KEY) return 'Groq GPT-OSS 120B'
  return 'غير مُعد'
}
