import { Header } from '@/components/layout/header'
import { AICommandCenter } from '@/components/agents/ai-command-center'

export default function AICommandPage() {
  return (
    <div className="flex flex-col h-full">
      <Header
        pageTitle="مركز الذكاء الاصطناعي"
        pageDescription="تواصل مع وكلاء MAGIXA AI"
      />
      <div className="flex-1 overflow-hidden p-5">
        <AICommandCenter />
      </div>
    </div>
  )
}
