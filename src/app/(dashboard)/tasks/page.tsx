import { Header } from '@/components/layout/header'
import { TasksView } from '@/components/tasks/tasks-view'

export default function TasksPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="المهام" pageDescription="لوحة كانبان وقائمة المهام" />
      <div className="flex-1 p-5 overflow-y-auto">
        <TasksView />
      </div>
    </div>
  )
}
