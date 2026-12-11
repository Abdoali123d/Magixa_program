import { describe, expect, it } from 'vitest'
import {
  buildDemoSalesMessage,
  getSalesMessageToneInstruction,
} from './sales-messages'

describe('sales message generation helpers', () => {
  const baseInput = {
    business_name: 'Lili Store',
    business_type: 'متجر ملابس',
    problem: 'تنظيم الطلبات والمخزون',
    service: 'متجر إلكتروني مرتبط بالمخزون',
    tone: 'friendly' as const,
  }

  it('uses the business name, type, problem, and proposed service in the fallback', () => {
    const message = buildDemoSalesMessage(baseInput)
    expect(message).toContain('Lili Store')
    expect(message).toContain('متجر ملابس')
    expect(message).toContain('تنظيم الطلبات والمخزون')
    expect(message).toContain('متجر إلكتروني مرتبط بالمخزون')
    expect(message).toContain('MAGIXA')
  })

  it('uses a natural opener for each requested tone', () => {
    const friendly = buildDemoSalesMessage({ ...baseInput, tone: 'friendly' })
    const professional = buildDemoSalesMessage({ ...baseInput, tone: 'professional' })
    const casual = buildDemoSalesMessage({ ...baseInput, tone: 'casual' })

    expect(friendly).toContain('حبيت أشارككم فكرة بسيطة')
    expect(professional).toContain('أود التواصل معكم')
    expect(casual).toContain('كنت حابب أشارككم فكرة')
    expect(new Set([friendly, professional, casual]).size).toBe(3)
  })

  it('uses safe defaults when no problem or service is supplied', () => {
    const message = buildDemoSalesMessage({
      business_name: 'متجر تجريبي',
      business_type: 'تجارة التجزئة',
      tone: 'friendly',
    })
    expect(message).toContain('تنظيم الطلبات ومتابعة الشغل اليومي')
    expect(message).toContain('بنطور حلول برمجية عملية')
  })

  it('returns meaningful instructions for every AI tone', () => {
    expect(getSalesMessageToneInstruction('friendly')).toContain('ودية')
    expect(getSalesMessageToneInstruction('professional')).toContain('مهنية')
    expect(getSalesMessageToneInstruction('casual')).toContain('خفيفة')
  })
})
