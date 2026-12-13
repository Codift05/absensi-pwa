import { and, eq } from 'drizzle-orm'
import { useDb, schema } from '../database'

/**
 * Menjaga tabel `leave_requests` selalu selaras dengan perubahan status di
 * `attendances` (koreksi BPH) agar daftar Izin dan Kuota Izin (`/ 8`) selalu cocok.
 */
export async function syncLeaveForAttendance(opts: {
  userId: string
  eventId: string
  status: 'HADIR' | 'IZIN' | 'ALFA'
  reason: string
  reviewerId: string
  now: Date
}) {
  const db = useDb()
  if (opts.status === 'IZIN') {
    await db.insert(schema.leaveRequests)
      .values({
        userId: opts.userId,
        eventId: opts.eventId,
        leaveType: 'DARURAT_HARI_H',
        reason: opts.reason,
        approvalStatus: 'APPROVED',
        reviewedBy: opts.reviewerId,
        reviewedAt: opts.now,
        reviewNote: 'Disinkronkan dari koreksi presensi BPH',
        /* Izin ini lahir dari koreksi presensi, bukan dari pengajuan beswan. */
        grantedByBph: true,
      })
      .onConflictDoUpdate({
        target: [schema.leaveRequests.userId, schema.leaveRequests.eventId],
        set: {
          approvalStatus: 'APPROVED',
          reviewedBy: opts.reviewerId,
          reviewedAt: opts.now,
          reviewNote: 'Disinkronkan dari koreksi presensi BPH',
          grantedByBph: true,
        },
      })
  } else if (opts.status === 'HADIR') {
    /* Jika beswan tercatat HADIR, hapus pengajuan izin pada agenda tersebut
       agar tidak muncul sebagai "Ditolak" dan tidak memotong kuota izin. */
    await db.delete(schema.leaveRequests).where(and(
      eq(schema.leaveRequests.userId, opts.userId),
      eq(schema.leaveRequests.eventId, opts.eventId),
    ))
  } else {
    await db.update(schema.leaveRequests)
      .set({
        approvalStatus: 'REJECTED',
        reviewedBy: opts.reviewerId,
        reviewedAt: opts.now,
        reviewNote: `Dibatalkan otomatis karena presensi diubah menjadi ${opts.status}`,
      })
      .where(and(
        eq(schema.leaveRequests.userId, opts.userId),
        eq(schema.leaveRequests.eventId, opts.eventId),
        eq(schema.leaveRequests.approvalStatus, 'APPROVED'),
      ))
  }
}
