import { describe, expect, it } from 'vitest'
import {
  cn, formatCurrency, formatDate, getRiskColor, getStatusColor,
  normalizeDomain, normalizePhone, slugify, stableStringify, timeAgo, truncate,
} from './utils'

describe('cn', () => {
  it('merges conflicting tailwind classes keeping the last', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4')
  })

  it('ignores falsy values', () => {
    expect(cn('text-sm', false, undefined, 'font-bold')).toBe('text-sm font-bold')
  })
})

describe('stableStringify', () => {
  it('sorts object keys recursively for deterministic hashes', () => {
    expect(stableStringify({ z: 1, a: { y: 2, b: 3 } })).toBe('{"a":{"b":3,"y":2},"z":1}')
    expect(stableStringify({ a: { b: 3, y: 2 }, z: 1 })).toBe('{"a":{"b":3,"y":2},"z":1}')
  })

  it('preserves array ordering and scalar values', () => {
    expect(stableStringify({ items: [3, 'x', true, null] })).toBe('{"items":[3,"x",true,null]}')
  })
})

describe('formatCurrency', () => {
  it('formats EGP with ar-EG locale and no fractional digits', () => {
    const expected = new Intl.NumberFormat('ar-EG', {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 0,
    }).format(1500)
    expect(formatCurrency(1500)).toBe(expected)
  })
})

describe('formatDate', () => {
  it('formats in Africa/Cairo timezone', () => {
    const date = '2026-01-15T12:00:00Z'
    const expected = new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeZone: 'Africa/Cairo',
    }).format(new Date(date))
    expect(formatDate(date)).toBe(expected)
  })
})

describe('timeAgo', () => {
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

  it('returns الآن for just now', () => {
    expect(timeAgo(new Date().toISOString())).toBe('الآن')
  })

  it('returns minutes', () => {
    expect(timeAgo(minutesAgo(5))).toBe('منذ 5 دقيقة')
  })

  it('returns hours', () => {
    expect(timeAgo(minutesAgo(120))).toBe('منذ 2 ساعة')
  })

  it('returns days', () => {
    expect(timeAgo(minutesAgo(3 * 24 * 60))).toBe('منذ 3 يوم')
  })

  it('falls back to formatted date for old dates', () => {
    const old = minutesAgo(40 * 24 * 60)
    expect(timeAgo(old)).toBe(formatDate(old))
  })
})

describe('truncate', () => {
  it('keeps short text unchanged', () => {
    expect(truncate('hello', 10)).toBe('hello')
  })

  it('truncates long text with ellipsis', () => {
    expect(truncate('hello world', 5)).toBe('hello…')
  })
})

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Hello World 2024!')).toBe('hello-world-2024')
  })

  it('collapses repeated separators', () => {
    expect(slugify('a  --  b')).toBe('a-b')
  })
})

describe('normalizePhone', () => {
  it('converts leading 0 to country code 20', () => {
    expect(normalizePhone('01012345678')).toBe('201012345678')
  })

  it('strips formatting characters', () => {
    expect(normalizePhone('+20 101 234 5678')).toBe('201012345678')
  })
})

describe('normalizeDomain', () => {
  it('strips www and lowercases', () => {
    expect(normalizeDomain('www.Example.com/path')).toBe('example.com')
  })

  it('keeps subdomains', () => {
    expect(normalizeDomain('app.example.com')).toBe('app.example.com')
  })
})

describe('color helpers', () => {
  it('getRiskColor returns known color and default', () => {
    expect(getRiskColor('low')).toBe('text-green-400')
    expect(getRiskColor('unknown')).toBe('text-slate-400')
  })

  it('getStatusColor returns known color and default', () => {
    expect(getStatusColor('WON')).toContain('green')
    expect(getStatusColor('whatever')).toContain('slate')
  })
})
