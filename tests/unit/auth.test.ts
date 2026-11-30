import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '~~/server/utils/auth'

describe('auth password hashing (scrypt)', () => {
  it('menghasilkan hash scrypt dengan salt acak dan memverifikasi kata sandi yang benar', async () => {
    const h1 = await hashPassword('RahasiaPSKSE!123')
    const h2 = await hashPassword('RahasiaPSKSE!123')

    expect(h1).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
    expect(h1).not.toBe(h2)
    await expect(verifyPassword('RahasiaPSKSE!123', h1)).resolves.toBe(true)
    await expect(verifyPassword('SalahPassword', h1)).resolves.toBe(false)
  })

  it('menolak format hash yang tidak valid dengan aman', async () => {
    await expect(verifyPassword('abc', '')).resolves.toBe(false)
    await expect(verifyPassword('abc', 'bcrypt$123$456')).resolves.toBe(false)
    await expect(verifyPassword('abc', 'scrypt$00$abcd')).resolves.toBe(false)
  })
})
