import { handleSchedule } from '@vercel/schedules'
import { NextResponse } from 'next/server'
import { runHourlyAutomation } from '@/lib/automation/engine'

export const maxDuration = 240

export const POST = handleSchedule(async (metadata) => {
  try {
    const summary = await runHourlyAutomation(metadata.executionId)

    console.info('MAGIXA scheduled automation completed:', {
      executionId: metadata.executionId,
      scheduleName: metadata.name,
      scheduledAt: metadata.scheduledAt.toISOString(),
      ...summary,
    })

    if (summary.organizationsFailed > 0) {
      throw new Error(`Automation partially failed for ${summary.organizationsFailed} organization(s)`)
    }
  } catch (error) {
    console.error('MAGIXA scheduled automation failed:', {
      executionId: metadata.executionId,
      scheduleName: metadata.name,
      error,
    })
    throw error
  }
})
