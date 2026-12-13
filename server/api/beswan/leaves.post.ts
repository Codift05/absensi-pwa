import { and, eq, sql } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireUser } from '~~/server/utils/auth'
import { MAX_LEAVE_QUOTA } from '~~/server/utils/points'
import { todayWita } from '~~/server/utils/time'

/* ===========================================================================
   PENGAJUAN IZIN DARING (Pasal 9 Ayat 6)
   - Reguler  : wajib diajukan maksimal H-1 sebelum kegiatan
   - Darurat  : hanya pada hari kegiatan, untuk kecelakaan, kedukaan keluarga
                inti, kambuhnya penyakit kronis, atau kebijaksanaan pengurus inti
   - Kuota    : maksimal 8 kali izin disetujui per periode
   =========================================================================== */

interface Body {
  eventId?: string
  leaveType?: 'REGULER_H1' | 'DARURAT_HARI_H'
  reason?: string
  letterUrl?: string
}

export default defineEventHandler(async (event) => {
  const session = await requireUser(event)
  const body = await readBody<Body>(event)
  const db = useDb()

  const eventId = String(body?.eventId ?? '').trim()
  const leaveType = body?.leaveType === 'DARURAT_HARI_H' ? 'DARURAT_HARI_H' : 'REGULER_H1'
  const reason = String(body?.reason ?? '').trim()
  const letterUrl = String(body?.letterUrl ?? '').trim() || null

  if (!eventId) throw createError({ statusCode: 400, statusMessage: 'Agenda kegiatan wajib dipilih.' })
  if (reason.length < 10) {
    throw createError({ statusCode: 400, statusMessage: 'Alasan izin minimal 10 karakter agar dapat diverifikasi BPH.' })
  }
  /*
   * Surat izin wajib untuk SETIAP pengajuan beswan, termasuk jalur darurat.
   * Satu-satunya perizinan yang boleh tanpa surat adalah yang diberikan
   * pengelola langsung saat membetulkan presensi - jalur itu tidak melewati
   * endpoint ini sama sekali, melainkan `syncLeaveForAttendance`.
   */
  if (!letterUrl) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tautan surat izin format pengurus inti wajib dilampirkan.',
    })
  }

  /* --- Kuota maksimal 8 kali (Pasal 9 Ayat 6) --- */
  const [{ used }] = await db
    .select({ used: sql<number>`COUNT(*)::int` })
    .from(schema.leaveRequests)
    .where(and(
      eq(schema.leaveRequests.userId, session.sub),
      eq(schema.leaveRequests.approvalStatus, 'APPROVED'),
    ))

  /*
   * COMDEV tidak terikat kuota ini. Ketidakhadiran mereka memang tidak
   * disanksi, sehingga membatasi berapa kali mereka boleh berizin hanya akan
   * memaksa mereka memilih alfa yang justru tidak berkonsekuensi apa-apa -
   * dan catatan alasannya hilang dari sistem.
   */
  const [pemohon] = await db
    .select({ isComdev: schema.users.isComdev })
    .from(schema.users)
    .where(eq(schema.users.id, session.sub))
    .limit(1)

  if (!pemohon?.isComdev && used >= MAX_LEAVE_QUOTA) {
    throw createError({
      statusCode: 409,
      statusMessage: `Kuota izin sudah habis (${used}/${MAX_LEAVE_QUOTA}). Pengajuan baru tidak dapat diproses.`,
    })
  }

  /* --- Validasi agenda & tenggat pengajuan --- */
  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, eventId)).limit(1)
  if (!ev) throw createError({ statusCode: 404, statusMessage: 'Agenda tidak ditemukan.' })
  if (ev.status === 'CLOSED') {
    throw createError({ statusCode: 423, statusMessage: 'Agenda sudah ditutup, izin tidak dapat diajukan.' })
  }

  const today = todayWita()
  if (ev.eventDate < today) {
    throw createError({ statusCode: 400, statusMessage: 'Agenda sudah lewat.' })
  }
  if (leaveType === 'REGULER_H1' && ev.eventDate <= today) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Izin reguler wajib diajukan maksimal H-1. Untuk hari-H gunakan jenis Izin Darurat.',
    })
  }
  if (leaveType === 'DARURAT_HARI_H' && ev.eventDate !== today) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Izin darurat hanya berlaku pada hari pelaksanaan kegiatan.',
    })
  }

  const created = await db.insert(schema.leaveRequests)
    .values({ userId: session.sub, eventId, leaveType, reason, letterUrl })
    .onConflictDoNothing({ target: [schema.leaveRequests.userId, schema.leaveRequests.eventId] })
    .returning({ id: schema.leaveRequests.id })

  if (created.length === 0) {
    throw createError({ statusCode: 409, statusMessage: 'Kamu sudah mengajukan izin untuk agenda ini.' })
  }

  return { ok: true, id: created[0]!.id, quota: { used, max: MAX_LEAVE_QUOTA } }
})
