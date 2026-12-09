import { Header } from '@/components/layout/header'
import { MarketingView } from '@/components/marketing/marketing-view'

export default function MarketingPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التسويق" pageDescription="الاستراتيجية والحملات والنمو العضوي" />
      <div className="flex-1 p-5 overflow-y-auto">
        <MarketingView />
      </div>
    </div>
  )
}
