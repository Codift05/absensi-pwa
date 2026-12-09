import { currentUserRow } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const user = await currentUserRow(event)
  return {
    id: user.id,
    noReg: user.noReg,
    fullName: user.fullName,
    faculty: user.faculty,
    phone: user.phone,
    role: user.role,
    position: user.position,
    isSuperAdmin: user.isSuperAdmin,
    canManageOrg: user.isSuperAdmin || user.canManageOrg,
    studyGroup: user.studyGroup,
    memberStatus: user.memberStatus,
  }
})
