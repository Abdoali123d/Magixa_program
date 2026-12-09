import { Header } from '@/components/layout/header'
import { KnowledgeView } from '@/components/knowledge/knowledge-view'

export default function KnowledgePage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="قاعدة المعرفة" pageDescription="وثائق ومعلومات MAGIXA المركزية" />
      <div className="flex-1 p-5 overflow-y-auto">
        <KnowledgeView />
      </div>
    </div>
  )
}
