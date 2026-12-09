import { Header } from '@/components/layout/header'
import { LeadsResearchView } from '@/components/crm/leads-research-view'

export default function LeadsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="بحث العملاء المحتملين" pageDescription="اكتشاف عملاء جدد في الإسكندرية والسوق المصري" />
      <div className="flex-1 p-5 overflow-y-auto">
        <LeadsResearchView />
      </div>
    </div>
  )
}
