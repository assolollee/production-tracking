import { AppError } from '../utils/app-error.js'

export function requireRole(role) {
  return (request, _response, next) => {
    if (request.user?.role !== role) return next(new AppError('Anda tidak memiliki akses untuk fitur ini.', 403))
    return next()
  }
}
