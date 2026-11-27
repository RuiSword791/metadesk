const USER_KEY = 'metadesk_user'
const PERMS_KEY = 'metadesk_perms'

export function saveAuth(user: any, permissions: string[]) {
  localStorage.setItem(USER_KEY, JSON.stringify(user || {}))
  localStorage.setItem(PERMS_KEY, JSON.stringify(permissions || []))
}

export function getAuth() {
  let user: any = {}
  let permissions: string[] = []
  try { user = JSON.parse(localStorage.getItem(USER_KEY) || '{}') } catch {}
  try { permissions = JSON.parse(localStorage.getItem(PERMS_KEY) || '[]') } catch {}
  return { user, permissions }
}

export function hasPerm(perm: string) {
  const { permissions } = getAuth()
  return permissions.includes('*') || permissions.includes(perm)
}

export function clearAuth() {
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem(PERMS_KEY)
}
