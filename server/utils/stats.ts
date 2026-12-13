import { sql } from 'drizzle-orm'
import { useDb } from '../database'
import {
  type QuarterKey, quarterRange, classifyActivity, attendancePercentage,
  spLevelFromAlfa, spLabel, round1, MAX_LEAVE_QUOTA, SP_CATEGORIES,
} from './points'
import { periodStartYear } from './time'

/* ===========================================================================
   AGREGASI REKAP KEAKTIFAN
   Satu kueri SQL agregat untuk seluruh beswan - dipakai oleh Dashboard BPH,
   Lampiran Persentase Keaktifan, dan kartu ringkasan Portal Beswan.
   =========================================================================== */

export interface PeriodFilter {
  quarter: QuarterKey
  from: string | null
  to: string | null
  label: string
}

export function resolvePeriod(quarter: string | undefined): PeriodFilter {
  const key = (['TW1', 'TW2', 'TW3', 'TW4', 'ALL'].includes(String(quarter))
    ? String(quarter)
    : 'ALL') as QuarterKey

  const range = quarterRange(key, periodStartYear())
  return {
    quarter: key,
    from: range?.from ?? null,
    to: range?.to ?? null,
    label: key === 'ALL' ? 'Keseluruhan Periode' : key,
  }
}

export interface BeswanRecap {
  userId: string
  noReg: string
  fullName: string
  studyGroup: 'REGULER' | 'KOAS_PROFESI'
  memberStatus: 'PENGURUS' | 'MAGANG'
  role: 'BESWAN' | 'BPH'
  /**
   * Anggota Department Community Development. Dibebaskan dari potongan poin
   * dan dari hitungan SP saat tidak mengikuti kegiatan, serta tidak terikat
   * kuota 8 izin (keputusan rapat pengurus, bukan Pedoman Dasar).
   */
  isComdev: boolean
  position: string | null
  hadir: number
  izin: number
  alfa: number
  /**
   * Alfa yang ikut menghitung menuju SP: hanya kegiatan resmi (Yayasan dan
   * Paguyuban), dan selalu sepanjang kepengurusan - bukan hanya periode yang
   * sedang dilihat. Lihat `spLevel`.
   */
  alfaSp: number
  belum: number
  /** Jumlah kegiatan terlaksana se-paguyuban pada periode ini. */
  totalEvents: number
  /**
   * Jumlah kegiatan yang menjadi tanggungan beswan ini, yaitu yang sudah
   * ditutup ketika ia memang sudah terdaftar. Inilah penyebut persentase
   * keaktifannya, bukan totalEvents.
   */
  accountableEvents: number
  attendancePoints: number
  bonusPoints: number
  totalPoints: number
  attendancePercent: number
  status: 'HIJAU' | 'KUNING' | 'MERAH'
  leaveUsed: number
  /** Batas kuota izin; `null` berarti tak terbatas (anggota COMDEV). */
  leaveQuota: number | null
  /**
   * Tingkat SP menurut Pasal 12 Ayat 2. Dihitung dari `alfaSp`, yaitu secara
   * KUMULATIF sepanjang kepengurusan dan hanya dari kegiatan resmi. Filter
   * triwulan di dasbor sengaja tidak mempersempitnya, karena Pasal 12
   * menghitung "3 kali / 6 kali / 9 kali" tanpa batas periode; mempersempitnya
   * akan membuat laporan triwulan menyebut SP lebih rendah dari yang nyata.
   */
  spLevel: 0 | 1 | 2 | 3
  spLabel: string
}

/** Jumlah kegiatan wajib terlaksana (status CLOSED, tidak termasuk kegiatan opsional) pada periode. */
export async function countClosedEvents(period: PeriodFilter): Promise<number> {
  const db = useDb()
  const rows = await db.execute<{ total: number }>(sql`
    SELECT COUNT(*)::int AS total
    FROM events
    WHERE status = 'CLOSED'
      AND category <> 'YAYASAN_OPSIONAL'
      ${period.from ? sql`AND event_date >= ${period.from}` : sql``}
      ${period.to ? sql`AND event_date <= ${period.to}` : sql``}
  `)
  return Number(readRows<{ total: number }>(rows)[0]?.total ?? 0)
}

type RawRecap = {
  user_id: string
  no_reg: string
  full_name: string
  study_group: 'REGULER' | 'KOAS_PROFESI'
  member_status: 'PENGURUS' | 'MAGANG'
  role: 'BESWAN' | 'BPH'
  is_comdev: boolean
  position: string | null
  hadir: number
  izin: number
  alfa: number
  alfa_sp: number
  attendance_points: string | number
  bonus_points: string | number
  leave_used: number
}

/**
 * Rekap seluruh beswan aktif pada satu periode.
 * `userId` opsional untuk mengambil satu beswan saja (Portal Beswan).
 */
export async function recapBeswan(period: PeriodFilter, userId?: string): Promise<BeswanRecap[]> {
  const db = useDb()

  const dFrom = period.from
  const dTo = period.to

  /* Jumlah kegiatan dan rekap per beswan tidak saling bergantung, jadi
     keduanya berangkat bersamaan. Di Neon satu perjalanan pulang-pergi
     sekitar 40 ms, sehingga menggabungkan keduanya memangkas separuh
     waktu tunggu endpoint ini. */
  const [totalEvents, rows] = await Promise.all([
    countClosedEvents(period),
    db.execute<RawRecap>(sql`
    SELECT
      u.id            AS user_id,
      u.no_reg        AS no_reg,
      u.full_name     AS full_name,
      u.study_group   AS study_group,
      u.member_status AS member_status,
      u.role          AS role,
      u.is_comdev     AS is_comdev,
      u.position      AS position,
      COALESCE(a.hadir, 0)::int             AS hadir,
      COALESCE(a.izin, 0)::int              AS izin,
      COALESCE(a.alfa, 0)::int              AS alfa,
      COALESCE(s.alfa_sp, 0)::int           AS alfa_sp,
      COALESCE(a.points, 0)::numeric        AS attendance_points,
      COALESCE(b.points, 0)::numeric        AS bonus_points,
      COALESCE(l.used, 0)::int              AS leave_used
    FROM users u
    LEFT JOIN (
      /*
       * Poin dan cacah kehadiran sengaja memakai cakupan yang BERBEDA.
       *
       * Poin dijumlahkan dari semua presensi, termasuk kegiatan yang
       * presensinya masih dibuka. Beswan sudah memindai dan poinnya sudah
       * tercatat di Riwayat, jadi menahannya sampai panitia menutup agenda
       * membuat Total Poin tampak tidak cocok dengan daftar riwayatnya.
       *
       * Cacah hadir/izin/alfa tetap hanya dari kegiatan yang sudah ditutup,
       * karena penyebut persentase keaktifan adalah jumlah kegiatan
       * terlaksana. Memasukkan kegiatan berjalan ke pembilang tanpa ikut di
       * penyebut akan menghasilkan persentase di atas 100%.
       */
      SELECT
        att.user_id,
        COUNT(*) FILTER (WHERE att.status = 'HADIR' AND e.status = 'CLOSED') AS hadir,
        COUNT(*) FILTER (WHERE att.status = 'IZIN'  AND e.status = 'CLOSED') AS izin,
        COUNT(*) FILTER (WHERE att.status = 'ALFA'  AND e.status = 'CLOSED') AS alfa,
        /*
         * Pada kegiatan yang masih dibuka, potongan ALFA belum final karena
         * beswan masih bisa memindai. Hanya poin yang benar-benar sudah
         * diperoleh (HADIR, dan IZIN yang bernilai nol) yang dijumlahkan.
         * Setelah agenda ditutup, seluruh nilai termasuk potongan ikut masuk.
         */
        SUM(att.points_earned) FILTER (
          WHERE e.status = 'CLOSED' OR att.status <> 'ALFA'
        )                                                                    AS points
      FROM attendances att
      JOIN events e ON e.id = att.event_id
      WHERE e.status <> 'UPCOMING'
        ${dFrom ? sql`AND e.event_date >= ${dFrom}` : sql``}
        ${dTo ? sql`AND e.event_date <= ${dTo}` : sql``}
      GROUP BY att.user_id
    ) a ON a.user_id = u.id
    LEFT JOIN (
      /*
       * Alfa untuk SP (Pasal 12 Ayat 2) berdiri sendiri dari cacah alfa di
       * atas, karena dua hal:
       *
       * 1. Hanya kegiatan RESMI yang dihitung. Rapat kepanitiaan/divisi
       *    dikecualikan atas keputusan rapat pengurus - yang hadir tetap
       *    mendapat poin Pasal 13 Ayat 2b, tetapi yang tidak hadir tidak
       *    digiring menuju surat peringatan.
       *
       * 2. TIDAK difilter periode. Pasal 12 menghitung kumulatif sepanjang
       *    kepengurusan. Kalau ikut dipersempit filter triwulan, beswan yang
       *    sudah menumpuk 6 alfa bisa tampak bersih hanya karena dasbornya
       *    sedang menampilkan satu triwulan.
       */
      SELECT att.user_id, COUNT(*) AS alfa_sp
      FROM attendances att
      JOIN events e ON e.id = att.event_id
      JOIN users cu ON cu.id = att.user_id
      WHERE att.status = 'ALFA'
        AND e.status = 'CLOSED'
        /* COMDEV dibebaskan: ketidakhadiran mereka tidak menggiring ke SP. */
        AND cu.is_comdev = FALSE
        AND e.category::text IN (${sql.join(SP_CATEGORIES.map(c => sql`${c}`), sql`, `)})
      GROUP BY att.user_id
    ) s ON s.user_id = u.id
    LEFT JOIN (
      SELECT bp.user_id, SUM(bp.points) AS points
      FROM bonus_points bp
      WHERE TRUE
        ${dFrom ? sql`AND bp.created_at >= ${dFrom}::date` : sql``}
        ${dTo ? sql`AND bp.created_at < (${dTo}::date + INTERVAL '1 day')` : sql``}
      GROUP BY bp.user_id
    ) b ON b.user_id = u.id
    LEFT JOIN (
      SELECT lr.user_id, COUNT(*) AS used
      FROM leave_requests lr
      WHERE lr.approval_status = 'APPROVED'
      GROUP BY lr.user_id
    ) l ON l.user_id = u.id
    WHERE u.is_active = TRUE
      ${userId ? sql`AND u.id = ${userId}` : sql``}
    ORDER BY u.full_name ASC
  `),
  ])

  return readRows<RawRecap>(rows).map((r) => {
    const hadir = Number(r.hadir)
    const izin = Number(r.izin)
    const alfa = Number(r.alfa)
    const alfaSp = Number(r.alfa_sp)
    const attendancePoints = round1(Number(r.attendance_points))
    const bonus = round1(Number(r.bonus_points))
    /*
     * Penyebut persentase memakai jumlah kegiatan yang benar-benar menjadi
     * tanggungan beswan ini, bukan seluruh kegiatan paguyuban.
     *
     * Saat sebuah agenda ditutup, sistem membuat satu baris untuk setiap
     * beswan aktif, sehingga hadir + izin + alfa tepat sama dengan jumlah
     * kegiatan yang ia tanggung. Beswan yang baru bergabung setelah sebuah
     * agenda ditutup tidak punya baris untuk agenda itu, dan memang tidak
     * adil bila ia dinilai atas kegiatan yang terjadi sebelum ia terdaftar.
     */
    const accountableEvents = hadir + izin + alfa
    const percent = attendancePercentage(hadir, izin, accountableEvents)
    const level = spLevelFromAlfa(alfaSp)

    return {
      userId: r.user_id,
      noReg: r.no_reg,
      fullName: r.full_name,
      studyGroup: r.study_group,
      memberStatus: r.member_status,
      role: r.role,
      isComdev: Boolean(r.is_comdev),
      position: r.position,
      hadir,
      izin,
      alfa,
      alfaSp,
      belum: Math.max(0, totalEvents - accountableEvents),
      totalEvents,
      accountableEvents,
      attendancePoints,
      bonusPoints: bonus,
      totalPoints: round1(attendancePoints + bonus),
      attendancePercent: percent,
      status: classifyActivity(percent),
      leaveUsed: Number(r.leave_used),
      /*
       * Pasal 9 Ayat 6 membatasi izin 8 kali. Batas itu tidak dikenakan pada
       * COMDEV, karena ketidakhadiran mereka memang tidak disanksi; menagih
       * kuota pada orang yang boleh tidak hadir tidak ada artinya.
       * `null` berarti tak terbatas. Sengaja bukan Infinity: JSON.stringify
       * mengubah Infinity menjadi null tanpa memberi tahu siapa pun, sehingga
       * nilainya akan tiba di layar sebagai null juga - lebih baik null itu
       * memang yang kita maksud sejak awal daripada hasil kecelakaan.
       */
      leaveQuota: Boolean(r.is_comdev) ? null : MAX_LEAVE_QUOTA,
      spLevel: level,
      spLabel: spLabel(level),
    } satisfies BeswanRecap
  })
}

/** Normalisasi hasil `db.execute` antara driver Neon (rows) dan postgres-js (array). */
export function readRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  if (res && typeof res === 'object' && Array.isArray((res as { rows?: T[] }).rows)) {
    return (res as { rows: T[] }).rows
  }
  return []
}
