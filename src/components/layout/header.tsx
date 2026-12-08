'use client'

import { Bell, Search, LogOut, User, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'

interface HeaderProps {
  pageTitle?: string
  pageDescription?: string
}

export function Header({ pageTitle, pageDescription }: HeaderProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-slate-950/90 backdrop-blur-sm px-5 gap-4">
      {/* Left: Page title */}
      <div className="flex flex-col min-w-0">
        {pageTitle && (
          <h1 className="text-sm font-semibold text-slate-100 truncate">{pageTitle}</h1>
        )}
        {pageDescription && (
          <p className="text-xs text-slate-500 truncate">{pageDescription}</p>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Search */}
        <button className="hidden md:flex items-center gap-2 h-8 px-3 rounded-lg border border-slate-800 bg-slate-900 text-slate-500 text-sm hover:border-slate-700 hover:text-slate-400 transition-colors">
          <Search className="h-3.5 w-3.5" />
          <span>بحث سريع...</span>
          <kbd className="hidden lg:flex h-5 items-center gap-0.5 rounded border border-slate-700 bg-slate-800 px-1.5 text-[10px] text-slate-400">
            ⌘K
          </kbd>
        </button>

        {/* Notifications */}
        <button className="relative h-8 w-8 rounded-lg border border-slate-800 bg-slate-900 flex items-center justify-center text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-colors">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-cyan-500" />
        </button>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 h-8 pl-2 pr-2.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors"
          >
            <div className="h-5 w-5 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center">
              <User className="h-3 w-3 text-white" />
            </div>
            <ChevronDown className={cn('h-3 w-3 text-slate-500 transition-transform', userMenuOpen && 'rotate-180')} />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-slate-800 bg-slate-900 shadow-xl z-50 py-1 animate-fade-in">
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                تسجيل الخروج
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
