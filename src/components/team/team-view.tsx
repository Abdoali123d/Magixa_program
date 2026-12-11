'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, UsersRound, Phone, Shield, Crown, User, AlertCircle, X, Copy, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, cn } from '@/lib/utils'

interface Member {
  id: string
  user_id: string
  role: 'owner' | 'admin' | 'member'
  joined_at: string
  profiles: { full_name: string; avatar_url?: string; phone?: string }
}

const ROLE_CFG = {
  owner: { label: 'المالك', icon: Crown, color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30' },
  admin: { label: 'مدير', icon: Shield, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30' },
  member: { label: 'عضو', icon: User, color: 'text-slate-400 bg-slate-500/10 border-slate-500/30' },
}

export function TeamView() {
  const [members, setMembers] = useState<Member[]>([])
  const [canManage, setCanManage] = useState(false)
  const [pendingInvitations, setPendingInvitations] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/team')
      if (res.ok) {
        const d = await res.json()
        setMembers(d.members ?? [])
        setCanManage(d.canManage === true)
        setPendingInvitations(Number.isInteger(d.pendingInvitations) ? d.pendingInvitations : 0)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">الفريق</h2>
          <p className="text-sm text-slate-500">{canManage ? `${members.length} أعضاء + ${pendingInvitations} دعوات معلقة` : `${members.length} أعضاء`} من 4 مقاعد للفريق</p>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setShowInviteModal(true)}>
            <Plus className="h-4 w-4" /> دعوة عضو
          </Button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-28 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />)}
        </div>
      ) : members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <UsersRound className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">لا يوجد أعضاء مسجلون</p>
            <p className="text-slate-600 text-sm mt-1">
              قم بإعداد Supabase وإنشاء المنظمة ثم ادعُ أعضاء الفريق
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map(member => {
            const roleCfg = ROLE_CFG[member.role]
            const RoleIcon = roleCfg.icon
            return (
              <div key={member.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex items-center gap-4 hover:border-slate-700 transition-colors">
                <div className="h-12 w-12 rounded-full bg-gradient-to-br from-cyan-500/30 to-violet-600/30 border border-slate-700 flex items-center justify-center flex-shrink-0">
                  <span className="text-lg font-bold text-slate-200">
                    {member.profiles.full_name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {member.profiles.full_name || 'مستخدم'}
                    </span>
                    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium flex-shrink-0', roleCfg.color)}>
                      <RoleIcon className="h-3 w-3" />
                      {roleCfg.label}
                    </span>
                  </div>
                  {member.profiles.phone && (
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {member.profiles.phone}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-700 mt-0.5">
                    انضم {formatDate(member.joined_at)}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">صلاحيات الأدوار</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(Object.entries(ROLE_CFG) as [string, typeof ROLE_CFG['owner']][]).map(([role, cfg]) => {
            const Icon = cfg.icon
            return (
              <div key={role} className="flex items-start gap-2.5">
                <div className={cn('rounded-lg p-1.5 border flex-shrink-0', cfg.color)}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-300">{cfg.label}</p>
                  <p className="text-[10px] text-slate-600 mt-0.5 leading-relaxed">
                    {role === 'owner' && 'وصول كامل، إدارة المنظمة، الصلاحيات'}
                    {role === 'admin' && 'إدارة الأعضاء، المالية، التكاملات'}
                    {role === 'member' && 'CRM، المشاريع، المهام، قاعدة المعرفة'}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {showInviteModal && canManage && (
        <InviteModal onClose={() => setShowInviteModal(false)} onSent={load} />
      )}
    </div>
  )
}

function InviteModal({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'member'>('member')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [invitationUrl, setInvitationUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) {
      setError('البريد الإلكتروني مطلوب')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(payload.error ?? 'فشل إنشاء الدعوة')
      }

      if (typeof payload.invitationUrl !== 'string' || !payload.invitationUrl.startsWith(window.location.origin + '/invite/')) {
        throw new Error('تم إنشاء الدعوة، لكن تعذر تجهيز رابط القبول. راجع إعدادات رابط التطبيق.')
      }

      setInvitationUrl(payload.invitationUrl)
      setSuccess(true)
      onSent()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ')
    } finally {
      setLoading(false)
    }
  }

  async function copyInvitationUrl() {
    if (!invitationUrl) return
    try {
      await navigator.clipboard.writeText(invitationUrl)
      setCopied(true)
    } catch {
      setError('تعذر النسخ تلقائيًا. انسخ الرابط يدويًا من الحقل.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">دعوة عضو جديد</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">
          {success ? (
            <div className="text-center py-4">
              <div className="h-12 w-12 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center mx-auto mb-3">
                <Check className="h-6 w-6 text-green-400" />
              </div>
              <p className="text-slate-200 font-medium">تم إنشاء الدعوة</p>
              <p className="text-slate-500 text-sm mt-1">
                ابعت الرابط للمدعو يدويًا. القبول متاح فقط من الحساب المسجل بنفس البريد الإلكتروني.
              </p>
              <div className="mt-4 flex gap-2">
                <input
                  aria-label="رابط قبول الدعوة"
                  readOnly
                  value={invitationUrl ?? ''}
                  onFocus={e => e.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200"
                />
                <Button type="button" size="sm" variant="secondary" onClick={() => void copyInvitationUrl()}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'تم النسخ' : 'نسخ'}
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-amber-400/80">لا يتم إرسال بريد إلكتروني تلقائيًا حاليًا.</p>
              <Button size="sm" variant="secondary" className="mt-4" onClick={onClose}>إغلاق</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4" /> {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">البريد الإلكتروني *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  placeholder="member@magixa.tech"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">الدور</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as 'admin' | 'member')}
                  className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
                >
                  <option value="member">عضو</option>
                  <option value="admin">مدير</option>
                </select>
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3">
                <AlertCircle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-slate-400">
                  لا يوجد إرسال بريد تلقائي حاليًا. بعد إنشاء الدعوة ستحصل على رابط آمن لمشاركته يدويًا مع البريد المحدد.
                </p>
              </div>
              <div className="flex gap-3">
                <Button type="submit" loading={loading} className="flex-1">إنشاء الدعوة</Button>
                <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
