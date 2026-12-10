import { z } from 'zod'

export const chatRequestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(4_000),
  })).min(1).max(30),
}).superRefine((value, ctx) => {
  const totalCharacters = value.messages.reduce((total, message) => total + message.content.length, 0)

  if (totalCharacters > 20_000) {
    ctx.addIssue({
      code: 'custom',
      path: ['messages'],
      message: 'Conversation exceeds the 20,000 character limit.',
    })
  }

  if (!value.messages.some(message => message.role === 'user')) {
    ctx.addIssue({
      code: 'custom',
      path: ['messages'],
      message: 'At least one user message is required.',
    })
  }
})

export const leadIdeaListSchema = z.array(z.object({
  business_name: z.string().min(2).max(180),
  business_category: z.string().max(100).default('غير محدد'),
  location: z.string().max(150).optional(),
  potential_problem: z.string().min(5).max(500),
  suggested_service: z.string().min(2).max(200),
  confidence_score: z.number().min(0).max(100).default(50),
  notes: z.string().max(500).optional(),
}).strip()).min(1).max(6)
