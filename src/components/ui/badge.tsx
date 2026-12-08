import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-slate-800 text-slate-300 border border-slate-700',
        cyan: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30',
        violet: 'bg-violet-500/15 text-violet-300 border border-violet-500/30',
        green: 'bg-green-500/15 text-green-300 border border-green-500/30',
        yellow: 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30',
        red: 'bg-red-500/15 text-red-300 border border-red-500/30',
        blue: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
        orange: 'bg-orange-500/15 text-orange-300 border border-orange-500/30',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
