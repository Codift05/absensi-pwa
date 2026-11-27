import { eq } from 'drizzle-orm'
import { useDb, schema } from '~~/server/database'
import { verifyPassword, issueSession } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ noReg?: string; password?: string }>(event)
  const noReg = String(body?.noReg ?? '').trim()
  const password = String(body?.password ?? '')

  if (!noReg || !password) {
    throw createError({ statusCode: 400, statusMessage: 'Nomor Registrasi dan kata sandi wajib diisi.' })
  }

  const db = useDb()
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.noReg, noReg))
    .limit(1)

  // Pesan seragam agar tidak membocorkan No. Reg mana yang terdaftar.
  const invalid = () => createError({
    statusCode: 401,
    statusMessage: 'Nomor Registrasi atau kata sandi tidak sesuai.',
  })

  if (!user) {
    // Samakan beban kerja agar waktu respons tidak membocorkan keberadaan akun.
    await verifyPassword(password, 'scrypt$00$00')
    throw invalid()
  }
  if (!user.isActive) {
    throw createError({ statusCode: 403, statusMessage: 'Akun beswan tidak aktif. Hubungi BPH.' })
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw invalid()
  }

  await issueSession(event, {
    sub: user.id,
    noReg: user.noReg,
    name: user.fullName,
    role: user.role,
  })

  return {
    ok: true,
    user: {
      id: user.id,
      noReg: user.noReg,
      fullName: user.fullName,
      role: user.role,
      studyGroup: user.studyGroup,
      memberStatus: user.memberStatus,
      position: user.position,
    },
  }
})
