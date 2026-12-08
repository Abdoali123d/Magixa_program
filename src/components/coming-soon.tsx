'use client'

import { Zap, ArrowRight } from 'lucide-react'
import Link from 'next/link'

interface ComingSoonProps {
  title: string
  description: string
}

export function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-80 gap-5 animate-fade-in">
      <div className="relative">
        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-600/20 border border-cyan-500/20 flex items-center justify-center">
          <Zap className="h-10 w-10 text-cyan-400" />
        </div>
        <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-cyan-500 pulse-dot border-2 border-slate-950" />
      </div>
      <div className="text-center max-w-md">
        <h2 className="text-xl font-bold text-slate-100 mb-2">{title}</h2>
        <p className="text-slate-500 text-sm">{description}</p>
        <p className="text-slate-600 text-xs mt-3">
          هذه الوحدة ضمن خطة التطوير المرحلية. يمكنك استخدام مركز الذكاء الاصطناعي في الوقت الحالي.
        </p>
      </div>
      <Link
        href="/ai-command"
        className="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
      >
        استخدم مركز الذكاء الاصطناعي
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}
