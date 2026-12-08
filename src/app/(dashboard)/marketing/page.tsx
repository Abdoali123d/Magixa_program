import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التسويق" pageDescription="الاستراتيجية والحملات" />
      <div className="flex-1 p-5">
        <ComingSoon title="التسويق" description="الاستراتيجية والحملات" />
      </div>
    </div>
  )
}
