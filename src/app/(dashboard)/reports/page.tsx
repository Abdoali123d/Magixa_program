import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التقارير" pageDescription="تقارير الأداء والتحليلات" />
      <div className="flex-1 p-5">
        <ComingSoon title="التقارير" description="تقارير الأداء والتحليلات" />
      </div>
    </div>
  )
}
