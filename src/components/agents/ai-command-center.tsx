'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, AlertCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, timeAgo } from '@/lib/utils'

interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  agent?: string
  timestamp: Date
  requiresApproval?: boolean
  approvalRequestId?: string
  executionId?: string
  dataSources?: string[]
  status?: 'thinking' | 'done' | 'error'
}

const QUICK_PROMPTS = [
  'ساعدني في ترتيب أولويات MAGIXA لهذا الأسبوع',
  'اقترح قطاعات أعمال يمكن أن تحتاج نظام POS أو إدارة مخزون',
  'اقترح استراتيجية تسويقية عملية بميزانية صفر',
  'حلل عرض سعر برمجي وحدد نقاط المخاطرة',
  'اكتب منشورًا لصفحة MAGIXA عن مشكلة تشغيلية',
  'ساعدني في تقسيم مشروع برمجي إلى مهام',
]

export function AICommandCenter() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: 'أهلاً بيك في مركز MAGIXA AI. طلبك بيتوجّه للتخصص المناسب من سجل الوكلاء، والوكيل يقدر يراجع بيانات المؤسسة المسموح له بيها ويسجل نتيجة التشغيل.\n\nالنطاق الحالي تحليلي وقراءة فقط: مفيش بحث ويب مباشر، ولا تعديل سجلات، ولا إرسال واتساب أو بريد، ولا نشر محتوى. أي إجراء خارجي أو حساس لازم يمر بموافقة منفصلة.',
      agent: 'MAGIXA Orchestrator',
      timestamp: new Date(),
      status: 'done',
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    if (!input.trim() || loading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    }

    const thinkingMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      agent: 'MAGIXA Orchestrator',
      timestamp: new Date(),
      status: 'thinking',
    }

    setMessages(prev => [...prev, userMessage, thinkingMessage])
    setInput('')
    setLoading(true)

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content,
          })),
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error ?? 'فشل في الاتصال بالوكيل')
      }

      const data = await response.json()

      setMessages(prev =>
        prev.map(m =>
          m.id === thinkingMessage.id
            ? {
                ...m,
                content: data.content,
                agent: data.agent ?? 'MAGIXA Orchestrator',
                status: 'done',
                requiresApproval: data.requiresApproval,
                approvalRequestId: data.approvalRequestId,
                executionId: data.executionId,
                dataSources: data.dataSources,
              }
            : m
        )
      )
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'حدث خطأ غير متوقع'
      setMessages(prev =>
        prev.map(m =>
          m.id === thinkingMessage.id
            ? { ...m, content: errorMsg, status: 'error' }
            : m
        )
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex gap-4 h-full">
      {/* Chat area */}
      <div className="flex-1 flex flex-col rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                'flex gap-3 animate-fade-in',
                message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              )}
            >
              {/* Avatar */}
              <div className={cn(
                'flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center',
                message.role === 'user'
                  ? 'bg-gradient-to-br from-cyan-500 to-violet-600'
                  : 'bg-slate-800 border border-slate-700'
              )}>
                {message.role === 'user'
                  ? <User className="h-4 w-4 text-white" />
                  : <Bot className="h-4 w-4 text-cyan-400" />
                }
              </div>

              {/* Bubble */}
              <div className={cn(
                'flex flex-col gap-1 max-w-[75%]',
                message.role === 'user' ? 'items-end' : 'items-start'
              )}>
                {message.agent && (
                  <span className="text-[10px] text-slate-500 px-1">{message.agent}</span>
                )}
                <div className={cn(
                  'rounded-2xl px-4 py-3 text-sm leading-relaxed',
                  message.role === 'user'
                    ? 'bg-cyan-500/20 text-cyan-50 border border-cyan-500/30'
                    : 'bg-slate-900 border border-slate-800 text-slate-200',
                  message.status === 'error' && 'bg-red-500/10 border-red-500/30 text-red-300'
                )}>
                  {message.status === 'thinking' ? (
                    <div className="flex items-center gap-1.5">
                      <div className="flex gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 pulse-dot" style={{ animationDelay: '0ms' }} />
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 pulse-dot" style={{ animationDelay: '300ms' }} />
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 pulse-dot" style={{ animationDelay: '600ms' }} />
                      </div>
                      <span className="text-slate-400 text-xs">يفكر...</span>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  )}
                </div>
                {message.requiresApproval && (
                  <div className="flex flex-col gap-1 text-xs text-yellow-400">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5" />
                      تم تسجيل طلب موافقة؛ لم يتم تنفيذ المهمة بعد.
                    </div>
                    {message.approvalRequestId && (
                      <a href="/approvals" className="text-cyan-400 underline underline-offset-2 hover:text-cyan-300">
                        مراجعة طلب الموافقة {message.approvalRequestId.slice(0, 8)}
                      </a>
                    )}
                  </div>
                )}
                {message.executionId && (
                  <span className="text-[10px] text-cyan-500/80 px-1">
                    تشغيل {message.executionId.slice(0, 8)} · {message.dataSources?.join('، ') || 'بدون بيانات مساندة'}
                  </span>
                )}
                <span className="text-[10px] text-slate-700 px-1">
                  {timeAgo(message.timestamp)}
                </span>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t border-slate-800 p-4">
          <div className="flex gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendMessage()
                }
              }}
              placeholder="اكتب سؤالك أو طلبك... (Enter للإرسال)"
              rows={1}
              className="flex-1 resize-none rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition-colors"
            />
            <Button
              onClick={sendMessage}
              loading={loading}
              disabled={!input.trim()}
              size="icon"
              className="rounded-xl h-10 w-10 flex-shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Suggestions panel */}
      <div className="hidden lg:flex flex-col w-64 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <span className="text-sm font-semibold text-slate-200">اقتراحات سريعة</span>
          </div>
          <div className="space-y-2">
            {QUICK_PROMPTS.map((prompt, i) => (
              <button
                key={i}
                onClick={() => setInput(prompt)}
                className="w-full text-right rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-700 hover:bg-slate-900 transition-all"
              >
                <p className="font-medium text-slate-300">{prompt}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Bot className="h-4 w-4 text-violet-400" />
            <span className="text-sm font-semibold text-slate-200">نطاق التنفيذ الحالي</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            الوكلاء يقرؤون بيانات المؤسسة حسب الصلاحية. وكيل إدارة المشاريع يستطيع تجهيز طلب موافقة على مهمة داخلية فقط؛ إنشاء المهمة لا يحدث إلا بعد موافقة المالك أو المدير. لا يوجد إرسال أو نشر خارجي.
          </p>
        </div>
      </div>
    </div>
  )
}
