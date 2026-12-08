import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الإعدادات" pageDescription="إعدادات النظام والحساب" />
      <div className="flex-1 p-5">
        <ComingSoon title="الإعدادات" description="إعدادات النظام والحساب" />
      </div>
    </div>
  )
}
