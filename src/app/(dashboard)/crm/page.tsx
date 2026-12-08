import { Header } from '@/components/layout/header'
import { CRMView } from '@/components/crm/crm-view'

export default function CRMPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="إدارة العملاء CRM" pageDescription="العملاء المحتملون والفرص والتواصل" />
      <div className="flex-1 p-5 overflow-y-auto">
        <CRMView />
      </div>
    </div>
  )
}
