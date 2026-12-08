import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الفريق" pageDescription="إدارة أعضاء الفريق" />
      <div className="flex-1 p-5">
        <ComingSoon title="الفريق" description="إدارة أعضاء الفريق" />
      </div>
    </div>
  )
}
