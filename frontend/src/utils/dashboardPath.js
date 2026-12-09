export function dashboardPath(role) {
  return role === 'admin' ? '/admin/dashboard' : '/dashboard'
}
