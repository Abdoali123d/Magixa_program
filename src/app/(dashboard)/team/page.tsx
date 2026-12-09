import { Header } from '@/components/layout/header'
import { TeamView } from '@/components/team/team-view'

export default function TeamPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الفريق" pageDescription="إدارة أعضاء فريق MAGIXA" />
      <div className="flex-1 p-5 overflow-y-auto">
        <TeamView />
      </div>
    </div>
  )
}
