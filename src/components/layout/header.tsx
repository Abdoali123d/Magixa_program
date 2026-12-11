'use client'

import { Bell, Search, LogOut, ChevronDown, Settings } from 'lucide-react'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import Link from 'next/link'

interface HeaderProps {
  pageTitle?: string
  pageDescription?: string
}

interface Notification {
  id: string
  title: string
  body: string
  is_read: boolean
  link?: string
  created_at: string
}

export function Header({ pageTitle, pageDescription }: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserEmail(user.email ?? null)
        // Try to get profile
        supabase.from('profiles').select('full_name').eq('id', user.id).single()
          .then(({ data }) => { if (data?.full_name) setUserName(data.full_name) })
        // Load notifications
        supabase.from('notifications').select('*').eq('user_id', user.id)
          .order('created_at', { ascending: false }).limit(5)
          .then(({ data }) => setNotifications(data ?? []))
      }
    })
  }, [])

  const unreadCount = notifications.filter(n => !n.is_read).length

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  async function markAllRead() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false)

      if (!error) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
      }
    }
  }

  const displayName = userName || userEmail?.split('@')[0] || 'مستخدم'
  const initials = displayName.charAt(0).toUpperCase()

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-slate-950/90 backdrop-blur-sm px-5 gap-4">
      {/* Left: Page title */}
      <div className="flex flex-col min-w-0">
        {pageTitle && <h1 className="text-sm font-semibold text-slate-100 truncate">{pageTitle}</h1>}
        {pageDescription && <p className="text-xs text-slate-500 truncate">{pageDescription}</p>}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Search shortcut */}
        <button className="hidden md:flex items-center gap-2 h-8 px-3 rounded-lg border border-slate-800 bg-slate-900 text-slate-500 text-sm hover:border-slate-700 hover:text-slate-400 transition-colors">
          <Search className="h-3.5 w-3.5" />
          <span className="text-xs">بحث سريع...</span>
          <kbd className="hidden lg:flex h-5 items-center rounded border border-slate-700 bg-slate-800 px-1.5 text-[10px] text-slate-500">⌘K</kbd>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setNotifOpen(!notifOpen); setUserMenuOpen(false) }}
            className="relative h-8 w-8 rounded-lg border border-slate-800 bg-slate-900 flex items-center justify-center text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-cyan-500 flex items-center justify-center text-[9px] font-bold text-slate-900">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute left-0 mt-1.5 w-80 rounded-xl border border-slate-800 bg-slate-900 shadow-2xl z-50 animate-fade-in overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
                <span className="text-xs font-semibold text-slate-200">الإشعارات</span>
                {unreadCount > 0 && (
                  <button onClick={markAllRead} className="text-[10px] text-cyan-400 hover:text-cyan-300">
                    تعليم الكل كمقروء
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-600">لا توجد إشعارات</div>
              ) : (
                <div>
                  {notifications.map(n => (
                    <div key={n.id} className={cn('px-4 py-3 border-b border-slate-800/50 last:border-0 hover:bg-slate-800/50 transition-colors', !n.is_read && 'bg-cyan-500/5')}>
                      {!n.is_read && <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-500 ml-1 mb-0.5" />}
                      <p className="text-xs font-medium text-slate-300">{n.title}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => { setUserMenuOpen(!userMenuOpen); setNotifOpen(false) }}
            className="flex items-center gap-2 h-8 pl-2 pr-2.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors"
          >
            <div className="h-5 w-5 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center text-[10px] font-bold text-white">
              {initials}
            </div>
            <span className="hidden md:block text-xs truncate max-w-24">{displayName}</span>
            <ChevronDown className={cn('h-3 w-3 text-slate-500 transition-transform', userMenuOpen && 'rotate-180')} />
          </button>

          {userMenuOpen && (
            <div className="absolute left-0 mt-1.5 w-48 rounded-xl border border-slate-800 bg-slate-900 shadow-xl z-50 py-1 animate-fade-in">
              {userEmail && (
                <div className="px-3 py-2 border-b border-slate-800">
                  <p className="text-xs text-slate-500 truncate">{userEmail}</p>
                </div>
              )}
              <Link href="/settings" onClick={() => setUserMenuOpen(false)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
                <Settings className="h-4 w-4" /> الإعدادات
              </Link>
              <button onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors">
                <LogOut className="h-4 w-4" /> تسجيل الخروج
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
