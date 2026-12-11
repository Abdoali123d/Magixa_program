import { describe, expect, it } from 'vitest'
import { extractAITokenUsage } from './ai-usage'

describe('extractAITokenUsage', () => {
  it('preserves complete provider usage', () => {
    expect(extractAITokenUsage({
      inputTokens: 120,
      outputTokens: 80,
      totalTokens: 200,
    })).toEqual({ inputTokens: 120, outputTokens: 80, totalTokens: 200 })
  })

  it('derives total only when both input and output are known', () => {
    expect(extractAITokenUsage({
      inputTokens: 21,
      outputTokens: 9,
    })).toEqual({ inputTokens: 21, outputTokens: 9, totalTokens: 30 })
  })

  it('does not replace a reported total with a calculated one', () => {
    expect(extractAITokenUsage({
      inputTokens: 21,
      outputTokens: 9,
      totalTokens: 35,
    }).totalTokens).toBe(35)
  })

  it('rejects missing, negative, infinite, and non-numeric usage values', () => {
    expect(extractAITokenUsage(null)).toEqual({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
    })
    expect(extractAITokenUsage({
      inputTokens: -1,
      outputTokens: Number.POSITIVE_INFINITY,
      totalTokens: '30',
    })).toEqual({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
    })
  })
})
