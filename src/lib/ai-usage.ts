export interface AITokenUsage {
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
}

function nonNegativeInteger(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return Math.floor(value)
}

/**
 * Normalizes provider usage returned by the AI SDK without inventing values.
 * Some providers expose only a total, while others expose input/output counts.
 */
export function extractAITokenUsage(value: unknown): AITokenUsage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { inputTokens: null, outputTokens: null, totalTokens: null }
  }

  const usage = value as Record<string, unknown>
  const inputTokens = nonNegativeInteger(usage.inputTokens)
  const outputTokens = nonNegativeInteger(usage.outputTokens)
  const reportedTotal = nonNegativeInteger(usage.totalTokens)
  const totalTokens = reportedTotal ?? (
    inputTokens !== null && outputTokens !== null
      ? inputTokens + outputTokens
      : null
  )

  return { inputTokens, outputTokens, totalTokens }
}
