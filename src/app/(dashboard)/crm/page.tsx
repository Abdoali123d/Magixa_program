import { Header } from '@/components/layout/header'
import { CRMTabs } from '@/components/crm/crm-tabs'

export default function CRMPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="إدارة العملاء CRM" pageDescription="العملاء المحتملون والعملاء والفرص" />
      <div className="flex-1 p-5 overflow-y-auto">
        <CRMTabs />
      </div>
    </div>
  )
}
