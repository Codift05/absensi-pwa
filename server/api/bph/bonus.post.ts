import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'

/* Poin Tambahan Pelaksanaan Program Kerja Divisi Non-Kepanitiaan
   (PROKER_BONUS - Pasal 13, nilai custom positif). */
export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const body = await readBody<{ userId?: string; activityName?: string; points?: number; notes?: string }>(event)

  const userId = String(body?.userId ?? '').trim()
  const activityName = String(body?.activityName ?? '').trim()
  const points = Number(body?.points)

  if (!userId) throw createError({ statusCode: 400, statusMessage: 'Beswan wajib dipilih.' })
  if (!activityName) throw createError({ statusCode: 400, statusMessage: 'Nama program kerja wajib diisi.' })
  /*
   * Nilai minus diizinkan. Selain poin tambahan proker (Pasal 13 Ayat 2c),
   * jalur ini juga dipakai untuk potongan yang diputuskan pengurus - misalnya
   * anggota COMDEV yang dibebaskan dari sanksi otomatis tetapi terbukti
   * sengaja tidak mengikuti kegiatan. Nol ditolak karena tidak menyatakan apa
   * pun, dan setiap penyesuaian wajib membawa nama kegiatan serta pemberinya.
   */
  if (!Number.isFinite(points) || points === 0 || Math.abs(points) > 100) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Penyesuaian poin harus antara -100 sampai 100, dan tidak boleh nol.',
    })
  }

  const db = useDb()
  const [row] = await db.insert(schema.bonusPoints).values({
    userId,
    activityName,
    points: Math.round(points),
    notes: String(body?.notes ?? '').trim() || null,
    grantedBy: session.sub,
  }).returning()

  return { ok: true, bonus: row }
})
