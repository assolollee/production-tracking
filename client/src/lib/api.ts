const API_URL = import.meta.env.VITE_API_URL ?? ''

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('jefadane-token')
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_URL}/api${path}`, { ...options, headers })
  } catch {
    throw new ApiError('API tidak dapat dihubungi. Pastikan backend berjalan di port 4000.', 0)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const message = body?.message ?? (response.status >= 500
      ? 'API gagal memproses permintaan. Periksa koneksi PostgreSQL dan log server.'
      : 'Permintaan gagal. Coba kembali.')
    throw new ApiError(message, response.status)
  }
  return body as T
}

export function toLocalDateTime(value?: string): string {
  const date = value ? new Date(value) : new Date()
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

export function toIso(value: string): string {
  return new Date(value).toISOString()
}
