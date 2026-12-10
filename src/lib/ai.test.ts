import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getModel, getProviderName, isAIConfigured } from './ai'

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

  it('uses Groq GPT-OSS when only GROQ_API_KEY is set', () => {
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
