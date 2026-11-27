/* Helper tampilan sisi klien - selaras dengan mesin poin di server. */

export type ActivityStatus = 'HIJAU' | 'KUNING' | 'MERAH'

export const STATUS_STYLE: Record<ActivityStatus, { bg: string; fg: string; label: string }> = {
  HIJAU: { bg: '#D1FAE5', fg: '#047857', label: 'HIJAU' },
  KUNING: { bg: '#FEF3C7', fg: '#B45309', label: 'KUNING' },
  MERAH: { bg: '#FFEDD5', fg: '#C2410C', label: 'MERAH' },
}

export const ATT_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  HADIR: { bg: '#D1FAE5', fg: '#047857', label: 'Hadir' },
  IZIN: { bg: '#E0E7FF', fg: '#4338CA', label: 'Izin' },
  ALFA: { bg: '#FFEDD5', fg: '#C2410C', label: 'Alfa' },
}

/** 7.5 → "7,5" ; 15 → "15" ; -10 → "-10" */
export function fmtPoints(n: number | string | null | undefined): string {
  const v = typeof n === 'string' ? Number.parseFloat(n) : n
  if (v === null || v === undefined || !Number.isFinite(v)) return '0'
  const r = Math.round(v * 10) / 10
  return Number.isInteger(r) ? String(r) : String(r).replace('.', ',')
}

/** Tambahkan tanda + untuk nilai positif. */
export function fmtPointsSigned(n: number | string | null | undefined): string {
  const v = typeof n === 'string' ? Number.parseFloat(n) : n
  if (v === null || v === undefined || !Number.isFinite(v)) return '0'
  return (v > 0 ? '+' : '') + fmtPoints(v)
}

export function fmtPercent(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '0%'
  const r = Math.round(n * 10) / 10
  return `${Number.isInteger(r) ? r : String(r).replace('.', ',')}%`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

export function greeting(d: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', hour12: false }).format(d))
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 19) return 'Selamat sore'
  return 'Selamat malam'
}

export function errMessage(e: unknown, fallback = 'Terjadi kendala. Coba lagi.'): string {
  const anyE = e as { statusMessage?: string; data?: { statusMessage?: string; message?: string }; message?: string }
  return anyE?.data?.statusMessage || anyE?.statusMessage || anyE?.data?.message || anyE?.message || fallback
}
