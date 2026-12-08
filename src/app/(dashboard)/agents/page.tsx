import { Header } from '@/components/layout/header'
import { AgentsRegistry } from '@/components/agents/agents-registry'

export default function AgentsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الوكلاء الذكيون" pageDescription="إدارة ومراقبة وكلاء MAGIXA AI" />
      <div className="flex-1 p-5">
        <AgentsRegistry />
      </div>
    </div>
  )
}
