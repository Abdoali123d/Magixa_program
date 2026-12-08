import { Header } from '@/components/layout/header'
import { ComingSoon } from '@/components/coming-soon'

export default function Page() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="بحث العملاء المحتملين" pageDescription="اكتشاف عملاء جدد بالذكاء الاصطناعي" />
      <div className="flex-1 p-5">
        <ComingSoon title="بحث العملاء المحتملين" description="اكتشاف عملاء جدد بالذكاء الاصطناعي" />
      </div>
    </div>
  )
}
