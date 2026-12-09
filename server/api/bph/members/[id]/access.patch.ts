import { eq } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { requireSuperAdmin } from '~~/server/utils/auth'

/* ===========================================================================
   PENGATURAN IZIN KELOLA PAGUYUBAN (KHUSUS SUPER ADMIN)
   Super Admin dapat mengaktifkan atau mencabut izin akses portal Kelola
   Paguyuban (`/bph/*`) secara langsung untuk beswan/pengurus mana pun.
   =========================================================================== */

interface Body {
  canManageOrg?: boolean
}

export default defineEventHandler(async (event) => {
  const session = await requireSuperAdmin(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody<Body>(event)

  if (typeof body?.canManageOrg !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Nilai izin akses wajib berupa boolean.' })
  }
  if (id === session.sub) {
    throw createError({ statusCode: 400, statusMessage: 'Izin akun Super Admin sendiri tidak dapat diubah dari sini.' })
  }

  const db = useDb()
  const [target] = await db.select({ id: schema.users.id, isSuperAdmin: schema.users.isSuperAdmin })
    .from(schema.users).where(eq(schema.users.id, id)).limit(1)

  if (!target) throw createError({ statusCode: 404, statusMessage: 'Beswan tidak ditemukan.' })
  if (target.isSuperAdmin) {
    throw createError({ statusCode: 400, statusMessage: 'Akses Super Admin tidak dapat dicabut.' })
  }

  const [updated] = await db.update(schema.users)
    .set({ canManageOrg: body.canManageOrg })
    .where(eq(schema.users.id, id))
    .returning({
      id: schema.users.id,
      fullName: schema.users.fullName,
      canManageOrg: schema.users.canManageOrg,
    })

  return { ok: true, user: updated }
})
