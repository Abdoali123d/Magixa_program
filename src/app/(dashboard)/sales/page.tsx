import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="المبيعات" pageDescription="فرص المبيعات والمتابعة" />
      <div className="flex-1 p-5">
        <ComingSoon title="المبيعات" description="فرص المبيعات والمتابعة" />
      </div>
    </div>
  )
}
