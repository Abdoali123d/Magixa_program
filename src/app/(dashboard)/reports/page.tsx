import { Header } from '@/components/layout/header'
import { ReportsView } from '@/components/reports/reports-view'

export default function ReportsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التقارير" pageDescription="تقارير الأداء والتحليلات بيانات حقيقية" />
      <div className="flex-1 p-5 overflow-y-auto">
        <ReportsView />
      </div>
    </div>
  )
}
