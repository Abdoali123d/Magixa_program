import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="قاعدة المعرفة" pageDescription="وثائق وموارد الشركة" />
      <div className="flex-1 p-5">
        <ComingSoon title="قاعدة المعرفة" description="وثائق وموارد الشركة" />
      </div>
    </div>
  )
}
