import { describe, expect, it } from 'vitest'
import {
  createMarketingCampaignSchema,
  updateMarketingCampaignSchema,
} from './marketing-validation'

describe('marketing campaign validation', () => {
  const validCampaign = {
    name: 'حملة SellFast',
    platform: 'فيسبوك',
    objective: 'جذب عملاء محتملين',
    start_date: '2026-12-01',
    end_date: '2026-12-20',
    notes: 'حملة اختبار',
  }

  it('accepts a valid campaign and defaults its status to draft', () => {
    const result = createMarketingCampaignSchema.safeParse(validCampaign)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.status).toBe('draft')
  })

  it('trims the campaign name', () => {
    const result = createMarketingCampaignSchema.safeParse({
      ...validCampaign,
      name: '  حملة SellFast  ',
    })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.name).toBe('حملة SellFast')
  })

  it('rejects unsupported platforms and statuses', () => {
    expect(createMarketingCampaignSchema.safeParse({
      ...validCampaign,
      platform: 'Snapchat',
    }).success).toBe(false)

    expect(createMarketingCampaignSchema.safeParse({
      ...validCampaign,
      status: 'published',
    }).success).toBe(false)
  })

  it('rejects impossible calendar dates', () => {
    expect(createMarketingCampaignSchema.safeParse({
      ...validCampaign,
      start_date: '2026-02-30',
    }).success).toBe(false)
  })

  it('rejects an end date earlier than the start date', () => {
    expect(createMarketingCampaignSchema.safeParse({
      ...validCampaign,
      start_date: '2026-12-20',
      end_date: '2026-12-01',
    }).success).toBe(false)
  })

  it('allows partial updates while validating supplied fields', () => {
    expect(updateMarketingCampaignSchema.safeParse({ status: 'paused' }).success).toBe(true)
    expect(updateMarketingCampaignSchema.safeParse({ end_date: '2026-02-30' }).success).toBe(false)
    expect(updateMarketingCampaignSchema.safeParse({}).success).toBe(true)
  })
})
