export function errorHandler(error, _request, response, _next) {
  if (error.code === '23505') {
    return response.status(409).json({ message: 'Data dengan nilai unik tersebut sudah ada.' })
  }
  if (error.code === '23503') {
    return response.status(400).json({ message: 'Referensi produksi atau mesin tidak valid.' })
  }
  const status = Number.isInteger(error.status) ? error.status : 500
  if (status >= 500) console.error(error)
  return response.status(status).json({ message: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message })
}
