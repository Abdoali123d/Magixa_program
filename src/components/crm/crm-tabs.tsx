'use client'

import { useState } from 'react'
import { Users, Building2, TrendingUp } from 'lucide-react'
import { CRMView } from './crm-view'
import { CustomersView } from './customers-view'
import { cn } from '@/lib/utils'

const TABS = [
  { id: 'leads', label: 'العملاء المحتملون', icon: Users },
  { id: 'customers', label: 'العملاء الفعليون', icon: Building2 },
]

export function CRMTabs() {
  const [active, setActive] = useState('leads')

  return (
    <div className="flex flex-col gap-5">
      {/* Tab nav */}
      <div className="flex gap-1 border-b border-slate-800">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              active === tab.id
                ? 'border-cyan-500 text-cyan-300'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            )}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {active === 'leads' && <CRMView />}
      {active === 'customers' && <CustomersView />}
    </div>
  )
}
