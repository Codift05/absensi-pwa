/* ===========================================================================
   Waktu - seluruh kegiatan PSKSE UNSRAT memakai zona WITA (Asia/Makassar).
   =========================================================================== */

export const TZ = 'Asia/Makassar'
export const TZ_OFFSET = '+08:00'

/** Gabungkan kolom `event_date` (YYYY-MM-DD) + `start_time` (HH:MM:SS) menjadi Date WITA. */
export function eventStartAt(eventDate: string, startTime: string): Date {
  const t = startTime.length === 5 ? `${startTime}:00` : startTime
  return new Date(`${eventDate}T${t}${TZ_OFFSET}`)
}

/** Tanggal hari ini menurut WITA, format YYYY-MM-DD. */
export function todayWita(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

export function formatClock(d: Date | string | null | undefined): string {
  if (!d) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(d)).replace('.', ':')
}

function toDate(d: Date | string): Date {
  if (typeof d === 'string' && d.length === 10) return new Date(`${d}T00:00:00${TZ_OFFSET}`)
  return new Date(d)
}

export function formatDateLong(d: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(toDate(d))
}

export function formatDateShort(d: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric',
  }).format(toDate(d))
}

/** Tahun awal periode kepengurusan (periode dimulai bulan September). */
export function periodStartYear(at: Date = new Date()): number {
  const month = Number(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, month: 'numeric' }).format(at))
  const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric' }).format(at))
  return month >= 9 ? year : year - 1
}
