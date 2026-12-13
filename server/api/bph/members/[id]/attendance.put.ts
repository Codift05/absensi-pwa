import { eq } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'
import { alfaPointsFor, calcAttendancePoints, isPointTier, type PointTier } from '~~/server/utils/points'
import { syncLeaveForAttendance } from '~~/server/utils/leaves'
import { eventStartAt, formatClock } from '~~/server/utils/time'

/* ===========================================================================
   KOREKSI PRESENSI SATU BESWAN OLEH BPH

   Menangani dua keluhan yang paling sering muncul:

     "Saya hadir tapi tidak terhitung."  -> status HADIR, dengan jam datang
       sebenarnya; poin dihitung ulang memakai aturan keterlambatan Pasal 13.

     "Saya sudah izin tapi tercatat alfa." -> status IZIN, bernilai 0 poin.

   Untuk kejadian yang jam datangnya tidak lagi mewakili keadaan sebenarnya,
   BPH boleh menetapkan sendiri tingkat poin Ayat 3 (penuh / setengah / satu),
   namun hanya ketiga besaran itu: lihat `PointTier` di server/utils/points.

   Baris presensi dibuat bila belum ada, sehingga kegiatan yang terlewat
   (misalnya beswan baru bergabung) tetap bisa dibetulkan.

   Setiap koreksi wajib menyertakan alasan dan dicatat siapa yang melakukan,
   karena status presensi ikut menentukan rekomendasi Surat Peringatan.
   =========================================================================== */

interface Body {
  eventId?: string
  status?: 'HADIR' | 'IZIN' | 'ALFA'
  /** Jam datang sebenarnya, format HH:MM WITA. Hanya dipakai untuk HADIR. */
  arrivedAt?: string
  isIncomplete?: boolean
  emergencyExempt?: boolean
  /**
   * Tingkat poin Pasal 13 Ayat 3 yang ditetapkan BPH: PENUH, SETENGAH, SATU,
   * atau AUTO untuk mengikuti jam datang. Hanya keempat nilai ini yang
   * diterima; angka poin bebas sengaja tidak pernah dibaca dari klien.
   */
  pointsTier?: string
  /** Alasan koreksi. Wajib, tersimpan sebagai jejak. */
  reason?: string
}

export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const userId = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)
  const db = useDb()

  const eventId = String(body?.eventId ?? '').trim()
  const status = body?.status
  const reason = String(body?.reason ?? '').trim()

  if (!eventId) throw createError({ statusCode: 400, statusMessage: 'Kegiatan wajib dipilih.' })
  if (!status || !['HADIR', 'IZIN', 'ALFA'].includes(status)) {
    throw createError({ statusCode: 400, statusMessage: 'Status presensi tidak valid.' })
  }
  if (reason.length < 5) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Alasan koreksi wajib diisi minimal 5 karakter agar dapat ditelusuri.',
    })
  }

  /* Tingkat poin ditolak mentah-mentah bila di luar daftar Pasal 13 Ayat 3,
     bukan diam-diam dijadikan AUTO: permintaan yang tidak dikenali lebih baik
     gagal terang-terangan daripada tersimpan sebagai angka yang lain. */
  const tierDiminta = body?.pointsTier
  if (tierDiminta !== undefined && tierDiminta !== null && tierDiminta !== '' && !isPointTier(tierDiminta)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tingkat poin tidak dikenali. Pilih poin penuh, setengah, satu poin, atau ikut jam datang.',
    })
  }
  const tier: PointTier = isPointTier(tierDiminta) ? tierDiminta : 'AUTO'

  const [beswan] = await db.select({
    id: schema.users.id,
    name: schema.users.fullName,
    isComdev: schema.users.isComdev,
  })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1)
  if (!beswan) throw createError({ statusCode: 404, statusMessage: 'Beswan tidak ditemukan.' })

  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, eventId)).limit(1)
  if (!ev) throw createError({ statusCode: 404, statusMessage: 'Kegiatan tidak ditemukan.' })
  if (ev.status === 'UPCOMING') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Kegiatan belum berlangsung, presensinya belum dapat dikoreksi.',
    })
  }

  /* --- Hitung ulang poin sesuai Pasal 13 --- */
  let checkedInAt: Date | null = null
  let lateMinutes = 0
  let points = 0

  if (status === 'HADIR') {
    const start = eventStartAt(ev.eventDate, ev.startTime)

    if (body?.arrivedAt && /^\d{2}:\d{2}$/.test(body.arrivedAt)) {
      checkedInAt = eventStartAt(ev.eventDate, `${body.arrivedAt}:00`)
    } else {
      /* Tanpa jam datang, anggap tepat waktu: BPH menyatakan beswan hadir
         namun tidak mencatat jamnya, dan menghukum keterlambatan yang tidak
         diketahui akan lebih keliru daripada tidak menghukumnya. */
      checkedInAt = start
    }

    lateMinutes = Math.max(0, Math.floor((checkedInAt.getTime() - start.getTime()) / 60000))
    points = calcAttendancePoints({
      basePoints: ev.basePoints,
      lateMinutes,
      isIncomplete: body?.isIncomplete,
      emergencyExempt: body?.emergencyExempt,
      tier,
    }).points
  } else if (status === 'ALFA') {
    points = alfaPointsFor({ isComdev: beswan.isComdev, alfaPenalty: ev.alfaPenalty })
  }

  const now = new Date()
  const values = {
    userId,
    eventId,
    status,
    checkedInAt,
    lateMinutes,
    isIncomplete: status === 'HADIR' ? !!body?.isIncomplete : false,
    emergencyExempt: status === 'HADIR' ? !!body?.emergencyExempt : false,
    pointsEarned: String(points),
    /* AUTO disimpan sebagai NULL supaya baris yang poinnya memang mengikuti
       jam kedatangan tidak terbaca seolah-olah pernah ditetapkan tangan. */
    pointsTier: status === 'HADIR' && tier !== 'AUTO' ? tier : null,
    method: 'KOREKSI',
    note: reason,
    correctedBy: session.sub,
    correctedAt: now,
  }

  const [saved] = await db.insert(schema.attendances)
    .values(values)
    .onConflictDoUpdate({
      target: [schema.attendances.userId, schema.attendances.eventId],
      set: {
        status: values.status,
        checkedInAt: values.checkedInAt,
        lateMinutes: values.lateMinutes,
        isIncomplete: values.isIncomplete,
        emergencyExempt: values.emergencyExempt,
        pointsEarned: values.pointsEarned,
        pointsTier: values.pointsTier,
        method: values.method,
        note: values.note,
        correctedBy: values.correctedBy,
        correctedAt: values.correctedAt,
      },
    })
    .returning({ id: schema.attendances.id })

  await syncLeaveForAttendance({
    userId,
    eventId,
    status,
    reason,
    reviewerId: session.sub,
    now,
  })

  return {
    ok: true,
    attendanceId: saved!.id,
    beswan: beswan.name,
    event: ev.title,
    status,
    points,
    tier,
    lateMinutes,
    clock: formatClock(checkedInAt),
  }
})
