import { z } from 'zod'

const campaignDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'تاريخ غير صالح')

const platformSchema = z.enum([
  'فيسبوك',
  'إنستغرام',
  'لينكدإن',
  'تيك توك',
  'واتساب',
  'عضوي / محتوى',
  'متعدد',
])

const statusSchema = z.enum(['draft', 'active', 'paused', 'ended'])

function validateCampaignDateRange(
  value: { start_date?: string | null; end_date?: string | null },
  ctx: z.RefinementCtx
) {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    ctx.addIssue({
      code: 'custom',
      path: ['end_date'],
      message: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.',
    })
  }
}

export const createMarketingCampaignSchema = z.object({
  name: z.string().trim().min(2).max(200),
  objective: z.string().max(200).optional().nullable(),
  platform: platformSchema,
  status: statusSchema.default('draft'),
  start_date: campaignDateSchema.optional().nullable(),
  end_date: campaignDateSchema.optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
}).superRefine(validateCampaignDateRange)

export const updateMarketingCampaignSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  objective: z.string().max(200).optional().nullable(),
  platform: platformSchema.optional(),
  status: statusSchema.optional(),
  start_date: campaignDateSchema.optional().nullable(),
  end_date: campaignDateSchema.optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
}).superRefine(validateCampaignDateRange)
