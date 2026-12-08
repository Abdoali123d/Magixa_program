import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="المهام" pageDescription="إدارة وتتبع المهام" />
      <div className="flex-1 p-5">
        <ComingSoon title="المهام" description="إدارة وتتبع المهام" />
      </div>
    </div>
  )
}
