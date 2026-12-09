// Worker de Cloudflare: sirve el build estático (dist/client o dist/admin)
// y reenvía /api/* y /storage/* a la API de Heroku. Así el navegador ve
// frontend y API bajo el mismo dominio y las cookies de Sanctum funcionan.

interface Env {
  API_ORIGIN: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

const PROXIED = ['/api/', '/storage/']

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!PROXIED.some((prefix) => url.pathname.startsWith(prefix))) {
      return env.ASSETS.fetch(request)
    }
    const target = new URL(url.pathname + url.search, env.API_ORIGIN)
    return fetch(new Request(target, request), { redirect: 'manual' })
  },
}
