import { Suspense } from 'react'
import { InvitationAcceptance } from '@/components/team/invitation-acceptance'

function InvitationFallback() {
  return (
    <div
      className="flex min-h-[70vh] items-center justify-center p-5 text-sm text-slate-400"
      dir="rtl"
      aria-live="polite"
    >
      جاري تحميل الدعوة...
    </div>
  )
}

export default function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  return (
    <Suspense fallback={<InvitationFallback />}>
      <InvitationContent params={params} />
    </Suspense>
  )
}

async function InvitationContent({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  return <InvitationAcceptance token={token} />
}
