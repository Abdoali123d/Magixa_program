import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الجودة والأمان" pageDescription="اختبار وفحص الأمان" />
      <div className="flex-1 p-5">
        <ComingSoon title="الجودة والأمان" description="اختبار وفحص الأمان" />
      </div>
    </div>
  )
}
