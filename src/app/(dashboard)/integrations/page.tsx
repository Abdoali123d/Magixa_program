import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التكاملات" pageDescription="ربط الخدمات الخارجية" />
      <div className="flex-1 p-5">
        <ComingSoon title="التكاملات" description="ربط الخدمات الخارجية" />
      </div>
    </div>
  )
}
