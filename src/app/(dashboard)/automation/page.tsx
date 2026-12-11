import { Header } from '@/components/layout/header'
import { AutomationCenter } from '@/components/automation/automation-center'

export default function AutomationPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الأتمتة" pageDescription="تشغيل الشركة تلقائيًا ومتابعة الإجراءات والموافقات" />
      <div className="flex-1 p-5 overflow-y-auto">
        <AutomationCenter />
      </div>
    </div>
  )
}
