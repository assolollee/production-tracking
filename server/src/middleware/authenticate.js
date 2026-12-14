import jwt from 'jsonwebtoken'
import { AppError } from '../utils/app-error.js'

export function authenticate(request, _response, next) {
  const token = request.headers.authorization?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return next(new AppError('Silakan login untuk melanjutkan.', 401))
  try {
    request.user = jwt.verify(token, process.env.JWT_SECRET)
    return next()
  } catch {
    return next(new AppError('Sesi sudah berakhir. Silakan login kembali.', 401))
  }
}
