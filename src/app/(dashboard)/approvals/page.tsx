import { Header } from '@/components/layout/header'
import { ApprovalsCenter } from '@/components/approvals/approvals-center'

export default function ApprovalsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="مركز الموافقات" pageDescription="مراجعة والموافقة على إجراءات الوكلاء" />
      <div className="flex-1 p-5 overflow-y-auto">
        <ApprovalsCenter />
      </div>
    </div>
  )
}
