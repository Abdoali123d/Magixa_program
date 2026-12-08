import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="تقويم المحتوى" pageDescription="جدولة ونشر المحتوى" />
      <div className="flex-1 p-5">
        <ComingSoon title="تقويم المحتوى" description="جدولة ونشر المحتوى" />
      </div>
    </div>
  )
}
