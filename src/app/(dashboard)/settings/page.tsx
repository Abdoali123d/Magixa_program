import { Header } from '@/components/layout/header'
import { SettingsView } from '@/components/settings/settings-view'

export default function SettingsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header pageTitle="الإعدادات" pageDescription="إعدادات المنظمة والنظام" />
      <div className="flex-1 p-5 overflow-y-auto">
        <SettingsView />
      </div>
    </div>
  )
}
