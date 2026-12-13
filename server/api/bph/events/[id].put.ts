import { eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { CATEGORY_MATRIX, alfaPointsFor, calcAttendancePoints, isPointTier, type EventCategory } from '~~/server/utils/points'
import { DEFAULT_RADIUS_METERS, isOnlineCategory, isValidCoords, normalizeRadius } from '~~/server/utils/geo'
import { eventStartAt } from '~~/server/utils/time'
import { readRows } from '~~/server/utils/stats'

/* ===========================================================================
   UBAH AGENDA

   Mengubah agenda bukan sekadar menimpa satu baris. Tanggal, jam mulai, dan
   kategori adalah bahan baku perhitungan Pasal 13, sehingga begitu salah
   satunya berubah, SELURUH presensi yang sudah tercatat pada agenda itu
   menjadi usang:

     HADIR  keterlambatannya dihitung ulang terhadap jam mulai yang baru,
            lalu poinnya mengikuti bobot kategori yang baru.
     ALFA   penaltinya mengikuti kategori yang baru.
     IZIN   tetap 0, tidak terpengaruh.

   Dua peralihan kategori menuntut lebih dari sekadar hitung ulang:

     menjadi opsional     baris ALFA DIHAPUS, karena kegiatan sukarela tidak
                          mengenal alfa. Membiarkannya bernilai 0 tidak cukup:
                          jumlah alfa ikut menentukan rekomendasi SP dan
                          penyebut persentase keaktifan.
     keluar dari opsional baris ALFA DIBUAT untuk beswan aktif yang tidak
                          punya catatan, tetapi hanya bila agendanya sudah
                          ditutup. Selama masih dibuka, mereka belum terlambat.

   Semuanya dikerjakan dalam SATU pernyataan SQL. Driver Neon HTTP tidak
   mendukung transaksi, dan pernyataan tunggal di PostgreSQL bersifat atomik,
   jadi mustahil ada keadaan setengah jadi: agenda berubah tetapi poinnya
   masih memakai aturan lama.

   Nilai poinnya sendiri dihitung di TypeScript lewat calcAttendancePoints,
   bukan ditulis ulang dalam SQL, supaya Pasal 13 tetap punya satu sumber
   kebenaran dan tidak bisa menyimpang diam-diam.
   =========================================================================== */

interface Body {
  title?: string
  description?: string
  category?: EventCategory
  eventDate?: string
  startTime?: string
  endTime?: string
  location?: string
  requireLocation?: boolean
  latitude?: number | null
  longitude?: number | null
  radiusMeters?: number
  authMode?: 'QR' | 'PIN'
}

interface Result {
  ok: true
  event: typeof schema.events.$inferSelect
  /** Benar bila tanggal, jam mulai, atau kategori berubah. */
  recalculated: boolean
  /** Jumlah baris presensi yang poinnya dihitung ulang. */
  rowsRecalculated: number
  /** Baris ALFA yang dihapus karena agenda menjadi kegiatan opsional. */
  alfaRemoved: number
  /** Baris ALFA yang dibuat karena agenda tidak lagi opsional. */
  alfaAdded: number
}

export default defineEventHandler(async (event): Promise<Result> => {
  await requireBph(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)
  const db = useDb()

  /* --- Validasi, sama ketatnya dengan saat agenda dibuat --- */
  const title = String(body?.title ?? '').trim()
  const category = body?.category as EventCategory
  const eventDate = String(body?.eventDate ?? '').trim()
  const startTime = String(body?.startTime ?? '').trim()
  const endTimeRaw = String(body?.endTime ?? '').trim()

  if (!title) throw createError({ statusCode: 400, statusMessage: 'Nama agenda wajib diisi.' })
  if (!CATEGORY_MATRIX[category]) {
    throw createError({ statusCode: 400, statusMessage: 'Kategori kegiatan tidak valid.' })
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    throw createError({ statusCode: 400, statusMessage: 'Tanggal kegiatan tidak valid.' })
  }
  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    throw createError({ statusCode: 400, statusMessage: 'Jam mulai tidak valid.' })
  }
  if (endTimeRaw && !/^\d{2}:\d{2}$/.test(endTimeRaw)) {
    throw createError({ statusCode: 400, statusMessage: 'Jam selesai tidak valid.' })
  }

  const [before] = await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1)
  if (!before) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })

  const spec = CATEGORY_MATRIX[category]
  const description = String(body?.description ?? '').trim() || null
  const location = String(body?.location ?? '').trim() || null
  const endTime = endTimeRaw ? `${endTimeRaw}:00` : null
  const authMode = body?.authMode === 'PIN' ? 'PIN' : 'QR'
  const startTimeFull = `${startTime}:00`

  const requireLocation = !isOnlineCategory(category) && Boolean(body?.requireLocation)
  const latitude = requireLocation && isValidCoords(body?.latitude, body?.longitude) ? body!.latitude! : null
  const longitude = requireLocation && isValidCoords(body?.latitude, body?.longitude) ? body!.longitude! : null
  const radiusMeters = requireLocation ? normalizeRadius(body?.radiusMeters) : DEFAULT_RADIUS_METERS

  if (requireLocation && (latitude === null || longitude === null)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Titik koordinat lokasi wajib diisi jika batas jarak GPS diaktifkan.',
    })
  }

  /* --- Apakah bahan baku perhitungan berubah? --- */
  const dasarBerubah
    = before.eventDate !== eventDate
    || before.startTime !== startTimeFull
    || before.category !== category

  const wasOptional = before.alfaPenalty === 0
  const nowOptional = spec.alfa === 0
  const hapusAlfa = nowOptional && !wasOptional
  const buatAlfa = !nowOptional && wasOptional && before.status === 'CLOSED'

  const setEvent = sql`
    title = ${title},
    description = ${description},
    category = ${category}::event_category,
    base_points = ${spec.base},
    alfa_penalty = ${spec.alfa},
    event_date = ${eventDate}::date,
    start_time = ${startTimeFull}::time,
    end_time = ${endTime ? sql`${endTime}::time` : sql`NULL`},
    location = ${location},
    require_location = ${requireLocation},
    latitude = ${latitude},
    longitude = ${longitude},
    radius_meters = ${radiusMeters},
    auth_mode = ${authMode}::auth_mode
  `

  /* --- Jalur ringan: tidak ada yang perlu disinkronkan --- */
  if (!dasarBerubah && !hapusAlfa && !buatAlfa) {
    const [row] = await db.update(schema.events)
      .set({ title, description, location, requireLocation, latitude, longitude, radiusMeters, authMode })
      .where(eq(schema.events.id, id))
      .returning()

    return {
      ok: true,
      event: row!,
      recalculated: false,
      rowsRecalculated: 0,
      alfaRemoved: 0,
      alfaAdded: 0,
    }
  }

  /* --- Hitung ulang setiap baris presensi memakai aturan Pasal 13 --- */
  const existing = await db.select({
    id: schema.attendances.id,
    status: schema.attendances.status,
    checkedInAt: schema.attendances.checkedInAt,
    isIncomplete: schema.attendances.isIncomplete,
    emergencyExempt: schema.attendances.emergencyExempt,
    /* Penetapan poin manual BPH ikut terbawa, supaya menyunting kategori atau
       jam mulai kegiatan tidak membatalkan keputusan yang sudah diambil. */
    pointsTier: schema.attendances.pointsTier,
    /* Menentukan apakah baris ALFA ini boleh dikenai potongan. */
    isComdev: schema.users.isComdev,
  })
    .from(schema.attendances)
    .innerJoin(schema.users, eq(schema.users.id, schema.attendances.userId))
    .where(eq(schema.attendances.eventId, id))

  const startAt = eventStartAt(eventDate, startTimeFull)

  /* Baris ALFA yang akan dihapus sengaja tidak ikut dihitung ulang: satu
     pernyataan SQL tidak boleh menyentuh baris yang sama dua kali. */
  const recalc = existing
    .filter(a => !(hapusAlfa && a.status === 'ALFA'))
    .map((a) => {
      if (a.status === 'HADIR') {
        const lateMinutes = a.checkedInAt
          ? Math.max(0, Math.floor((new Date(a.checkedInAt).getTime() - startAt.getTime()) / 60000))
          : 0
        const { points } = calcAttendancePoints({
          basePoints: spec.base,
          lateMinutes,
          isIncomplete: a.isIncomplete,
          emergencyExempt: a.emergencyExempt,
          tier: isPointTier(a.pointsTier) ? a.pointsTier : null,
        })
        return { id: a.id, lateMinutes, points }
      }
      /*
       * IZIN selalu 0. ALFA mengikuti penalti kategori yang baru, KECUALI
       * untuk anggota COMDEV yang dibebaskan dari potongan ketidakhadiran.
       */
      if (a.status !== 'ALFA') return { id: a.id, lateMinutes: 0, points: 0 }
      return { id: a.id, lateMinutes: 0, points: alfaPointsFor({ isComdev: a.isComdev, alfaPenalty: spec.alfa }) }
    })

  /* --- Rangkai menjadi satu pernyataan atomik --- */
  const parts = [sql`ev AS (UPDATE events SET ${setEvent} WHERE id = ${id}::uuid RETURNING 1)`]

  if (hapusAlfa) {
    parts.push(sql`
      del AS (
        DELETE FROM attendances
         WHERE event_id = ${id}::uuid AND status = 'ALFA'
        RETURNING 1
      )`)
  }

  if (buatAlfa) {
    parts.push(sql`
      add AS (
        INSERT INTO attendances (user_id, event_id, status, points_earned)
        SELECT u.id, ${id}::uuid, 'ALFA',
               CASE WHEN u.is_comdev THEN 0 ELSE ${spec.alfa} END
          FROM users u
         WHERE u.is_active = TRUE
           AND NOT EXISTS (
             SELECT 1 FROM attendances a
              WHERE a.user_id = u.id AND a.event_id = ${id}::uuid
           )
        ON CONFLICT (user_id, event_id) DO NOTHING
        RETURNING 1
      )`)
  }

  if (recalc.length) {
    const tuples = recalc.map(r => sql`(${r.id}::uuid, ${r.lateMinutes}::int, ${r.points}::numeric)`)
    parts.push(sql`vals(aid, late, pts) AS (VALUES ${sql.join(tuples, sql`, `)})`)
    parts.push(sql`
      upd AS (
        UPDATE attendances a
           SET late_minutes = v.late, points_earned = v.pts
          FROM vals v
         WHERE a.id = v.aid
        RETURNING 1
      )`)
  }

  const hasil = readRows<{ removed: number; added: number; updated: number }>(await db.execute(sql`
    WITH ${sql.join(parts, sql`, `)}
    SELECT
      ${hapusAlfa ? sql`(SELECT COUNT(*)::int FROM del)` : sql`0`}        AS removed,
      ${buatAlfa ? sql`(SELECT COUNT(*)::int FROM add)` : sql`0`}         AS added,
      ${recalc.length ? sql`(SELECT COUNT(*)::int FROM upd)` : sql`0`}    AS updated
  `))[0]

  const [row] = await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1)

  return {
    ok: true,
    event: row!,
    recalculated: dasarBerubah,
    rowsRecalculated: Number(hasil?.updated ?? 0),
    alfaRemoved: Number(hasil?.removed ?? 0),
    alfaAdded: Number(hasil?.added ?? 0),
  }
})
