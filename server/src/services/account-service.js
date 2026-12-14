import bcrypt from 'bcryptjs'
import { AccountModel } from '../models/account-model.js'
import { AuthModel } from '../models/auth-model.js'
import { AppError } from '../utils/app-error.js'

const accountModel = new AccountModel()
const authModel = new AuthModel()
const validRoles = new Set(['admin', 'operator'])

function validateAccount(data) {
  const username = typeof data.username === 'string' ? data.username.trim().toLowerCase() : ''
  const fullName = typeof data.fullName === 'string' ? data.fullName.trim() : ''
  const role = data.role
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new AppError('Username harus 3–60 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.')
  }
  if (!fullName || fullName.length > 120) throw new AppError('Nama lengkap wajib diisi (maksimal 120 karakter).')
  if (!validRoles.has(role)) throw new AppError('Role akun tidak valid.')
  return { username, fullName, role }
}

function shiftForRole(role, shiftId) {
  if (role === 'admin') return null
  if (typeof shiftId !== 'string' || !shiftId) throw new AppError('Operator wajib dihubungkan dengan shift.')
  return shiftId
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 100) {
    throw new AppError('Password harus 10–100 karakter.')
  }
}

export class AccountService {
  async list() {
    const [users, shifts] = await Promise.all([accountModel.list(), authModel.listShifts()])
    return { users, shifts }
  }

  async create(data) {
    const account = validateAccount(data)
    const shiftId = shiftForRole(account.role, data.shiftId)
    if (shiftId && !(await authModel.findShift(shiftId))) throw new AppError('Shift tidak aktif atau tidak ditemukan.')
    validatePassword(data.password)
    const passwordHash = await bcrypt.hash(data.password, 10)
    return accountModel.create({ ...account, shiftId, passwordHash })
  }

  async update(id, data, actorId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new AppError('ID akun tidak valid.')
    }
    const current = await accountModel.findById(id)
    if (!current) throw new AppError('Akun tidak ditemukan.', 404)
    const account = validateAccount({ ...data, username: current.username })
    const shiftId = shiftForRole(account.role, data.shiftId)
    if (shiftId && !(await authModel.findShift(shiftId))) throw new AppError('Shift tidak aktif atau tidak ditemukan.')
    const active = data.active === true
    if (id === actorId && (account.role !== 'admin' || !active)) {
      throw new AppError('Akun admin yang sedang digunakan tidak dapat dinonaktifkan atau diubah rolenya.')
    }
    if (current.role === 'admin' && current.active && (account.role !== 'admin' || !active)) {
      if ((await accountModel.countActiveAdmins()) <= 1) {
        throw new AppError('Admin aktif terakhir tidak dapat dinonaktifkan atau diubah rolenya.')
      }
    }
    return accountModel.update(id, { ...account, shiftId, active })
  }

  async resetPassword(id, password) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new AppError('ID akun tidak valid.')
    }
    validatePassword(password)
    if (!(await accountModel.findById(id))) throw new AppError('Akun tidak ditemukan.', 404)
    const passwordHash = await bcrypt.hash(password, 10)
    await accountModel.setPassword(id, passwordHash)
  }
}
