import { Header } from '@/components/layout/header'
import { FinanceView } from '@/components/finance/finance-view'

export default function FinancePage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الإدارة المالية" pageDescription="الإيرادات والمصروفات والتقارير" />
      <div className="flex-1 p-5 overflow-y-auto">
        <FinanceView />
      </div>
    </div>
  )
}
