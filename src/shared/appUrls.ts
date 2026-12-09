export function appUrl(app: 'client' | 'admin', route = ''): string {
  if (import.meta.env.DEV) {
    const url = new URL(window.location.href)
    url.port = app === 'client' ? '5173' : '5174'
    url.pathname = '/'
    url.search = ''
    url.hash = route
    return url.toString()
  }
  const base = app === 'client' ? import.meta.env.VITE_CLIENT_URL : import.meta.env.VITE_ADMIN_URL
  return base ? `${String(base).replace(/\/$/, '')}/${route}` : `../${app}/${route}`
}
