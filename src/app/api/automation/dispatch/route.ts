import { handleSchedule } from '@vercel/schedules'
import { runHourlyAutomation } from '@/lib/automation/engine'

export const maxDuration = 240

export const POST = handleSchedule(async (metadata) => {
  // Preview deployments share the configured Supabase environment by default.
  // Only the production deployment is allowed to run company automation.
  if (process.env.VERCEL_ENV !== 'production') {
    console.info('MAGIXA automation skipped outside production:', {
      environment: process.env.VERCEL_ENV ?? 'local',
      executionId: metadata.executionId,
    })
    return
  }

  // Fail closed until migrations 002–011 have been safely adopted by the
  // existing Supabase project and the owner explicitly enables automation.
  if (process.env.MAGIXA_AUTOMATION_ENABLED !== 'true') {
    console.info('MAGIXA automation is disabled by the production feature flag:', {
      executionId: metadata.executionId,
      scheduleName: metadata.name,
    })
    return
  }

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
