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
  if (!Number.isFinite(points) || points <= 0 || points > 100) {
    throw createError({ statusCode: 400, statusMessage: 'Poin tambahan harus bernilai 1 sampai 100.' })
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
