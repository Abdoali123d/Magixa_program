import { Header } from '@/components/layout/header'
import { SalesView } from '@/components/sales/sales-view'

export default function SalesPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="المبيعات" pageDescription="Pipeline الفرص وتوليد رسائل المبيعات" />
      <div className="flex-1 p-5 overflow-y-auto">
        <SalesView />
      </div>
    </div>
  )
}
