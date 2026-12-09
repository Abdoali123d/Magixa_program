/**
 * MAGIXA AI — Unified AI Provider
 *
 * Uses Groq (free tier) as the default provider.
 * Falls back to OpenAI if OPENAI_API_KEY is set.
 *
 * Groq free tier models (as of Dec 2026):
 *  - llama-3.3-70b-versatile  → best quality, general use
 *  - llama-3.1-8b-instant     → fastest, simple tasks
 *  - gemma2-9b-it             → good for structured output
 *
 * Get a free Groq key at: https://console.groq.com
 */

export function getModel(task: 'chat' | 'fast' | 'structured' = 'chat') {
  // Prefer OpenAI if key exists
  if (process.env.OPENAI_API_KEY) {
    const { createOpenAI } = require('@ai-sdk/openai')
    const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY })
    return openai('gpt-4o-mini')
  }

  // Use Groq (free)
  if (process.env.GROQ_API_KEY) {
    const { createGroq } = require('@ai-sdk/groq')
    const groq = createGroq({ apiKey: process.env.GROQ_API_KEY })
    if (task === 'fast') return groq('llama-3.1-8b-instant')
    if (task === 'structured') return groq('gemma2-9b-it')
    return groq('llama-3.3-70b-versatile')
  }

  return null
}

export function isAIConfigured(): boolean {
  return !!(process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY)
}

export function getProviderName(): string {
  if (process.env.OPENAI_API_KEY) return 'OpenAI GPT-4o-mini'
  if (process.env.GROQ_API_KEY) return 'Groq Llama 3.3'
  return 'غير مُعد'
}
