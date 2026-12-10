import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getModel, getProviderName, isAIConfigured } from './ai'
import { chatRequestSchema, leadIdeaListSchema } from './ai-validation'

describe('AI provider selection', () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY
    delete process.env.GROQ_API_KEY
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reports unconfigured when no API keys are set', () => {
    expect(isAIConfigured()).toBe(false)
    expect(getProviderName()).toBe('غير مُعد')
    expect(getModel()).toBeNull()
  })

  it('uses Groq when only GROQ_API_KEY is set', () => {
    vi.stubEnv('GROQ_API_KEY', 'test-groq-key')

    expect(isAIConfigured()).toBe(true)
    expect(getProviderName()).toBe('Groq GPT-OSS 120B')
    expect(getModel()).not.toBeNull()
    expect(getModel('fast')).not.toBeNull()
    expect(getModel('structured')).not.toBeNull()
  })

  it('prefers OpenAI when OPENAI_API_KEY is set', () => {
    vi.stubEnv('GROQ_API_KEY', 'test-groq-key')
    vi.stubEnv('OPENAI_API_KEY', 'test-openai-key')

    expect(isAIConfigured()).toBe(true)
    expect(getProviderName()).toBe('OpenAI GPT-4o-mini')
    expect(getModel()).not.toBeNull()
    expect(getModel('fast')).not.toBeNull()
  })
})


describe('AI request validation', () => {
  it('accepts a bounded conversation containing a user message', () => {
    expect(chatRequestSchema.safeParse({
      messages: [{ role: 'user', content: 'Hello' }],
    }).success).toBe(true)
  })

  it('rejects oversized conversations before sending them to a provider', () => {
    expect(chatRequestSchema.safeParse({
      messages: [{ role: 'user', content: 'x'.repeat(4_001) }],
    }).success).toBe(false)

    expect(chatRequestSchema.safeParse({
      messages: Array.from({ length: 6 }, () => ({ role: 'user', content: 'x'.repeat(4_000) })),
    }).success).toBe(false)
  })

  it('requires a user message and rejects empty conversations', () => {
    expect(chatRequestSchema.safeParse({
      messages: [{ role: 'assistant', content: 'Hello' }],
    }).success).toBe(false)
    expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false)
  })

  it('validates sector ideas and strips unverified contact details from model output', () => {
    const parsed = leadIdeaListSchema.safeParse([{
      business_name: 'محل ملابس نسائية',
      business_category: 'تجارة',
      location: 'الإسكندرية',
      potential_problem: 'متابعة الطلبات والمخزون بشكل يدوي',
      suggested_service: 'متجر إلكتروني ونظام مخزون',
      confidence_score: 70,
      phone: '+201000000000',
      website: 'https://fabricated.example',
    }])
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data[0]).not.toHaveProperty('phone')
      expect(parsed.data[0]).not.toHaveProperty('website')
    }
  })

  it('rejects malformed AI-generated sector ideas', () => {
    expect(leadIdeaListSchema.safeParse([{
      business_name: '',
      potential_problem: 'short',
      suggested_service: '',
    }]).success).toBe(false)
  })
})
