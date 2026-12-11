'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Bot, Users, UserSearch, TrendingUp,
  Megaphone, CalendarDays, FolderKanban, CheckSquare,
  Code2, ShieldCheck, Wallet, BookOpen, Bell, Plug,
  BarChart3, Settings, UsersRound, Zap, Workflow, ChevronLeft,
  ChevronRight, Sparkles
} from 'lucide-react'
import { useState } from 'react'

const navItems = [
  { label: 'نظرة عامة', labelEn: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'مركز الذكاء', labelEn: 'AI Command', href: '/ai-command', icon: Sparkles },
  { label: 'الوكلاء', labelEn: 'Agents', href: '/agents', icon: Bot },
  { label: 'الأتمتة', labelEn: 'Automation', href: '/automation', icon: Workflow },
  { label: 'CRM', labelEn: 'CRM', href: '/crm', icon: Users },
  { label: 'بحث العملاء', labelEn: 'Leads Research', href: '/leads', icon: UserSearch },
  { label: 'المبيعات', labelEn: 'Sales', href: '/sales', icon: TrendingUp },
  { label: 'التسويق', labelEn: 'Marketing', href: '/marketing', icon: Megaphone },
  { label: 'تقويم المحتوى', labelEn: 'Content', href: '/content', icon: CalendarDays },
  { label: 'المشاريع', labelEn: 'Projects', href: '/projects', icon: FolderKanban },
  { label: 'المهام', labelEn: 'Tasks', href: '/tasks', icon: CheckSquare },
  { label: 'التطوير', labelEn: 'Development', href: '/development', icon: Code2 },
  { label: 'الجودة والأمان', labelEn: 'QA & Security', href: '/qa', icon: ShieldCheck },
  { label: 'المالية', labelEn: 'Finance', href: '/finance', icon: Wallet },
  { label: 'قاعدة المعرفة', labelEn: 'Knowledge', href: '/knowledge', icon: BookOpen },
  { label: 'الموافقات', labelEn: 'Approvals', href: '/approvals', icon: Bell },
  { label: 'التكاملات', labelEn: 'Integrations', href: '/integrations', icon: Plug },
  { label: 'التقارير', labelEn: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'الفريق', labelEn: 'Team', href: '/team', icon: UsersRound },
  { label: 'الإعدادات', labelEn: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside
      className={cn(
        'relative flex flex-col h-screen border-r border-slate-800 bg-slate-950 transition-all duration-200',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center h-14 border-b border-slate-800 px-4 gap-2.5', collapsed && 'justify-center px-0')}>
        <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center">
          <Zap className="h-4 w-4 text-white" />
        </div>
        {!collapsed && (
          <span className="font-bold text-slate-100 text-base tracking-tight">
            MAGIXA <span className="text-cyan-400">AI</span>
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150',
                active
                  ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800',
                collapsed && 'justify-center px-0'
              )}
            >
              <item.icon className={cn('flex-shrink-0 h-4 w-4', active ? 'text-cyan-400' : '')} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 h-6 w-6 rounded-full border border-slate-700 bg-slate-900 flex items-center justify-center text-slate-400 hover:text-slate-200 hover:border-slate-600 transition-colors z-10"
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>

      {/* Footer */}
      <div className={cn('border-t border-slate-800 p-3', collapsed && 'flex justify-center')}>
        {!collapsed && (
          <p className="text-xs text-slate-600 text-center">MAGIXA AI v1.0</p>
        )}
      </div>
    </aside>
  )
}
