import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { AuthModel } from '../models/auth-model.js'
import { AppError } from '../utils/app-error.js'

const authModel = new AuthModel()

export class AuthService {
  listShifts() {
    return authModel.listShifts()
  }

  async login({ username, password, shiftId }) {
    if (!username || !password) throw new AppError('Username dan password wajib diisi.')
    const user = await authModel.findUserByUsername(username.trim())
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new AppError('Username atau password tidak sesuai.', 401)
    }
    let selectedShift = null
    if (user.role !== 'admin') {
      const shifts = await authModel.listShifts()
      if (!shifts.length) throw new AppError('Belum ada shift aktif yang dapat dipilih.', 503)
      if (!shiftId) return { requiresShift: true, shifts }
      if (!shifts.some((item) => item.id === shiftId)) throw new AppError('Pilih shift aktif yang tersedia.', 403)
      selectedShift = await authModel.setUserShift(user.id, shiftId)
      if (!selectedShift) throw new AppError('Akun atau shift sudah tidak aktif. Silakan coba kembali.', 403)
    }
    const activeShiftId = selectedShift?.id ?? null
    const shiftName = selectedShift?.name ?? 'Administrator'
    const claims = { sub: user.id, username: user.username, role: user.role, shiftId: activeShiftId }
    const token = jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: '12h' })
    return {
      token,
      user: { id: user.id, username: user.username, name: user.full_name, role: user.role, shiftId: activeShiftId, shiftName },
    }
  }

  async currentUser(claims) {
    const user = await authModel.findUserByUsername(claims.username)
    if (!user) throw new AppError('Sesi tidak valid.', 401)
    if (user.role === 'admin') {
      return { id: user.id, username: user.username, name: user.full_name, role: user.role, shiftId: null, shiftName: 'Administrator' }
    }
    if (!claims.shiftId || user.shiftId !== claims.shiftId || !user.shiftName) {
      throw new AppError('Shift akun berubah. Silakan login kembali.', 401)
    }
    return { id: user.id, username: user.username, name: user.full_name, role: user.role, shiftId: user.shiftId, shiftName: user.shiftName }
  }
}
