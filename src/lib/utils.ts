import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Deterministic JSON serialization for hashing JSONB values across DB round-trips. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null'
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }

  const record = value as Record<string, unknown>
  const entries = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)

  return `{${entries.join(',')}}`
}

export function formatCurrency(amount: number, currency = 'EGP') {
  return new Intl.NumberFormat('ar-EG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: string | Date, locale = 'ar-EG') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'Africa/Cairo',
  }).format(new Date(date))
}

export function formatDateTime(date: string | Date, locale = 'ar-EG') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Cairo',
  }).format(new Date(date))
}

export function timeAgo(date: string | Date): string {
  const now = new Date()
  const then = new Date(date)
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000)

  if (seconds < 60) return 'الآن'
  if (seconds < 3600) return `منذ ${Math.floor(seconds / 60)} دقيقة`
  if (seconds < 86400) return `منذ ${Math.floor(seconds / 3600)} ساعة`
  if (seconds < 2592000) return `منذ ${Math.floor(seconds / 86400)} يوم`
  return formatDate(date)
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length) + '…'
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .trim()
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').replace(/^0/, '20')
}

export function normalizeDomain(url: string): string {
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`)
    return u.hostname.replace('www.', '').toLowerCase()
  } catch {
    return url.toLowerCase().trim()
  }
}

export function getRiskColor(level: string): string {
  switch (level) {
    case 'low': return 'text-green-400'
    case 'medium': return 'text-yellow-400'
    case 'high': return 'text-orange-400'
    case 'critical': return 'text-red-400'
    default: return 'text-slate-400'
  }
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    active: 'bg-cyan-500/20 text-cyan-300',
    completed: 'bg-green-500/20 text-green-300',
    pending: 'bg-yellow-500/20 text-yellow-300',
    failed: 'bg-red-500/20 text-red-300',
    disabled: 'bg-slate-500/20 text-slate-400',
    NEW: 'bg-blue-500/20 text-blue-300',
    QUALIFIED: 'bg-cyan-500/20 text-cyan-300',
    WON: 'bg-green-500/20 text-green-300',
    LOST: 'bg-red-500/20 text-red-300',
    CONTACTED: 'bg-purple-500/20 text-purple-300',
  }
  return map[status] ?? 'bg-slate-500/20 text-slate-400'
}
