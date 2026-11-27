import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'

/* Penandaan status pembinaan pada Panel Radar SP. */
export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const body = await readBody<{ userId?: string; level?: number; isCounseled?: boolean; note?: string }>(event)

  const userId = String(body?.userId ?? '').trim()
  const level = Number(body?.level)
  if (!userId) throw createError({ statusCode: 400, statusMessage: 'Beswan tidak valid.' })
  if (![1, 2, 3].includes(level)) throw createError({ statusCode: 400, statusMessage: 'Tingkat SP tidak valid.' })

  const isCounseled = body?.isCounseled !== false
  const db = useDb()

  await db.insert(schema.spCounselings).values({
    userId,
    level,
    isCounseled,
    counseledAt: isCounseled ? new Date() : null,
    counseledBy: session.sub,
    note: String(body?.note ?? '').trim() || null,
  }).onConflictDoUpdate({
    target: [schema.spCounselings.userId, schema.spCounselings.level],
    set: {
      isCounseled,
      counseledAt: isCounseled ? new Date() : null,
      counseledBy: session.sub,
      note: String(body?.note ?? '').trim() || null,
    },
  })

  return { ok: true }
})
