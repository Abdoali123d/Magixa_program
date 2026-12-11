export type SalesMessageTone = 'friendly' | 'professional' | 'casual'

export interface SalesMessageInput {
  business_name: string
  business_type: string
  problem?: string
  service?: string
  tone: SalesMessageTone
}

const TONE_INSTRUCTIONS: Record<SalesMessageTone, string> = {
  friendly: 'ودية وبسيطة، كأنك بتبدأ تعارف محترم.',
  professional: 'مهنية ومباشرة، مع احترام وقت صاحب النشاط.',
  casual: 'خفيفة وطبيعية من غير مبالغة أو ألفة زائدة.',
}

export function getSalesMessageToneInstruction(tone: SalesMessageTone): string {
  return TONE_INSTRUCTIONS[tone]
}

export function buildDemoSalesMessage(input: SalesMessageInput): string {
  const businessName = input.business_name.trim()
  const businessType = input.business_type.trim()
  const problem = input.problem?.trim() || 'تنظيم الطلبات ومتابعة الشغل اليومي'
  const service = input.service?.trim()

  const opening = input.tone === 'professional'
    ? `أود التواصل معكم بخصوص نشاط ${businessName}.`
    : input.tone === 'casual'
      ? `كنت حابب أشارككم فكرة ممكن تفيد نشاط ${businessName}.`
      : `حبيت أشارككم فكرة بسيطة ممكن تفيد نشاط ${businessName}.`

  const proposedSolution = service
    ? `ممكن نناقش حل زي ${service} لو مناسب لاحتياجكم.`
    : 'بنطور حلول برمجية عملية لتنظيم الشغل حسب احتياج كل نشاط.'

  return `السلام عليكم،

أنا من فريق MAGIXA للبرمجيات في الإسكندرية.

${opening}

إدارة أنشطة ${businessType} ممكن يكون فيها تفاصيل كتير، و${problem} أحيانًا بياخد وقت ومجهود.

${proposedSolution}

لو مناسب لحضرتكم، نقدر نتكلم بشكل مختصر ونفهم احتياجكم أكتر. 👋`
}
