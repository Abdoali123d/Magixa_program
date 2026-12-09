import { Header } from '@/components/layout/header'
import { QAView } from '@/components/qa/qa-view'

export default function QAPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الجودة والأمان" pageDescription="فحص الأمان، RLS، Auth، وسلامة النظام" />
      <div className="flex-1 p-5 overflow-y-auto">
        <QAView />
      </div>
    </div>
  )
}
