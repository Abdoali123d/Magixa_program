import { Header } from '@/components/layout/header'
import { ContentCalendar } from '@/components/content/content-calendar'

export default function ContentPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="تقويم المحتوى" pageDescription="كتابة وجدولة محتوى السوشيال ميديا" />
      <div className="flex-1 p-5 overflow-y-auto">
        <ContentCalendar />
      </div>
    </div>
  )
}
