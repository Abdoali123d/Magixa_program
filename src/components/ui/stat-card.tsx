import * as React from 'react'
import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  trend?: { value: number; label: string }
  color?: 'cyan' | 'violet' | 'green' | 'yellow' | 'red' | 'blue'
  className?: string
}

const colorMap = {
  cyan: { icon: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20' },
  violet: { icon: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/20' },
  green: { icon: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20' },
  yellow: { icon: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
  red: { icon: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20' },
  blue: { icon: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
}

export function StatCard({ title, value, icon: Icon, trend, color = 'cyan', className }: StatCardProps) {
  const colors = colorMap[color]

  return (
    <div
      className={cn(
        'rounded-xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col gap-3 hover:border-slate-700 transition-colors',
        className
      )}
    >
      <div className="flex items-start justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={cn('rounded-lg p-2 border', colors.bg, colors.border)}>
          <Icon className={cn('h-4 w-4', colors.icon)} />
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-100">{value}</p>
        {trend && (
          <p className={cn('text-xs mt-1', trend.value >= 0 ? 'text-green-400' : 'text-red-400')}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}% {trend.label}
          </p>
        )}
      </div>
    </div>
  )
}
