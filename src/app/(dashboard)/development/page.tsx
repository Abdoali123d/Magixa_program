import { Header } from '@/components/layout/header'
import { DevelopmentView } from '@/components/development/development-view'

export default function DevelopmentPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="التطوير" pageDescription="مساعد الكود، المعمار التقني، Security Checklist" />
      <div className="flex-1 p-5 overflow-y-auto">
        <DevelopmentView />
      </div>
    </div>
  )
}
