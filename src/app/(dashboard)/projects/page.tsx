import { Header } from '@/components/layout/header'
import { ProjectsView } from '@/components/projects/projects-view'

export default function ProjectsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="المشاريع" pageDescription="إدارة وتتبع مشاريع MAGIXA" />
      <div className="flex-1 p-5 overflow-y-auto">
        <ProjectsView />
      </div>
    </div>
  )
}
