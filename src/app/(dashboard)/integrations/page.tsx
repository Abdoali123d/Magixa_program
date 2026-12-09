import { Header } from '@/components/layout/header'
import { IntegrationsView } from '@/components/integrations/integrations-view'

export default function IntegrationsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التكاملات" pageDescription="ربط الخدمات الخارجية بالمفاتيح الحقيقية" />
      <div className="flex-1 p-5 overflow-y-auto">
        <IntegrationsView />
      </div>
    </div>
  )
}
