import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التطوير" pageDescription="وكيل التطوير ومراجعة الكود" />
      <div className="flex-1 p-5">
        <ComingSoon title="التطوير" description="وكيل التطوير ومراجعة الكود" />
      </div>
    </div>
  )
}
