import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { AxSqlServerConfigModel } from '../models/ax-sqlserver-config-model.js'
import { AppError } from '../utils/app-error.js'

const configModel = new AxSqlServerConfigModel()
const encryptionKeyError = 'AX_SQLSERVER_ENCRYPTION_KEY harus berupa kunci acak 32-byte Base64 atau 64 karakter hexadecimal.'

function encryptionKey() {
  const value = process.env.AX_SQLSERVER_ENCRYPTION_KEY ?? ''
  if (/^[\da-f]{64}$/i.test(value)) return Buffer.from(value, 'hex')
  if (/^[A-Za-z0-9+/]{43}=$/.test(value)) {
    const key = Buffer.from(value, 'base64')
    if (key.length === 32 && key.toString('base64') === value) return key
  }
  throw new AppError(encryptionKeyError, 503)
}

function isEncryptionKeyConfigured() {
  const value = process.env.AX_SQLSERVER_ENCRYPTION_KEY ?? ''
  if (/^[\da-f]{64}$/i.test(value)) return true
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) return false
  const key = Buffer.from(value, 'base64')
  return key.length === 32 && key.toString('base64') === value
}

function encryptPassword(password) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()])
  return {
    passwordCiphertext: ciphertext.toString('base64'),
    passwordIv: iv.toString('base64'),
    passwordAuthTag: cipher.getAuthTag().toString('base64'),
  }
}

function decryptPassword(config) {
  if (!config.passwordCiphertext || !config.passwordIv || !config.passwordAuthTag) {
    throw new AppError('Password SQL Server belum disimpan.')
  }
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      encryptionKey(),
      Buffer.from(config.passwordIv, 'base64'),
    )
    decipher.setAuthTag(Buffer.from(config.passwordAuthTag, 'base64'))
    return Buffer.concat([
      decipher.update(Buffer.from(config.passwordCiphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8')
  } catch {
    throw new AppError('Password SQL Server tidak dapat dibuka. Periksa apakah AX_SQLSERVER_ENCRYPTION_KEY telah berubah.', 503)
  }
}

function validateQuery(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 20000) {
    throw new AppError('Query SQL wajib diisi dan maksimal 20.000 karakter.')
  }
  const query = value.trim()
  if (query.includes(';')) throw new AppError('Query hanya boleh berisi satu statement tanpa titik koma.')

  let firstStatement = query
  while (firstStatement.startsWith('--') || firstStatement.startsWith('/*')) {
    if (firstStatement.startsWith('--')) {
      firstStatement = firstStatement.replace(/^--[^\r\n]*(?:\r?\n|$)/, '').trimStart()
    } else {
      const commentEnd = firstStatement.indexOf('*/')
      if (commentEnd < 0) throw new AppError('Komentar query SQL tidak ditutup.')
      firstStatement = firstStatement.slice(commentEnd + 2).trimStart()
    }
  }
  if (!/^(SELECT|WITH)\b/i.test(firstStatement)) {
    throw new AppError('Query harus berupa SELECT atau CTE yang diawali WITH.')
  }
  const executableText = query
    .replace(/--[^\r\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:''|[^'])*'/g, ' ')
  if (/\b(INSERT|UPDATE|DELETE|MERGE|EXEC(?:UTE)?|CREATE|ALTER|DROP|TRUNCATE|INTO)\b/i.test(executableText)) {
    throw new AppError('Query hanya boleh membaca data; operasi tulis atau DDL tidak diizinkan.')
  }
  if (!/@productionId\b/i.test(executableText)) {
    throw new AppError('Query wajib menggunakan parameter @productionId.')
  }
  return query
}

function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(`${field} wajib diisi.`)
  const text = value.trim()
  if (text.length > maxLength) throw new AppError(`${field} maksimal ${maxLength} karakter.`)
  return text
}

function publicConfig(config) {
  return {
    server: config?.server ?? '',
    port: config?.port ?? 1433,
    databaseName: config?.databaseName ?? '',
    username: config?.username ?? '',
    queryText: config?.queryText ?? '',
    enabled: config?.enabled ?? false,
    encrypt: config?.encrypt ?? true,
    trustServerCertificate: config?.trustServerCertificate ?? false,
    passwordConfigured: Boolean(config?.passwordCiphertext),
    encryptionKeyConfigured: isEncryptionKeyConfigured(),
    updatedAt: config?.updatedAt ?? null,
  }
}

export class AxSqlServerConfigService {
  async getSettings() {
    return publicConfig(await configModel.get())
  }

  async saveSettings(data) {
    if (!data || typeof data !== 'object') throw new AppError('Konfigurasi SQL Server tidak valid.')
    const server = requiredText(data.server, 'Server', 255)
    const port = Number(data.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new AppError('Port harus berupa angka antara 1 dan 65535.')
    const databaseName = requiredText(data.databaseName, 'Database', 128)
    const username = requiredText(data.username, 'Username', 128)
    const queryText = validateQuery(data.queryText)
    const enabled = data.enabled === true
    const existing = await configModel.get()
    const password = typeof data.password === 'string' ? data.password : ''

    let encryptedPassword = existing
      ? {
          passwordCiphertext: existing.passwordCiphertext,
          passwordIv: existing.passwordIv,
          passwordAuthTag: existing.passwordAuthTag,
        }
      : { passwordCiphertext: null, passwordIv: null, passwordAuthTag: null }

    if (password) {
      encryptedPassword = encryptPassword(password)
    } else if (enabled && !encryptedPassword.passwordCiphertext) {
      throw new AppError('Masukkan password SQL Server sebelum mengaktifkan koneksi.')
    }

    const saved = await configModel.save({
      server,
      port,
      databaseName,
      username,
      ...encryptedPassword,
      queryText,
      enabled,
      encrypt: data.encrypt !== false,
      trustServerCertificate: data.trustServerCertificate === true,
    })
    return publicConfig(saved)
  }

  async getEnabledConfig() {
    const config = await configModel.get()
    if (!config?.enabled) return null
    return { ...config, password: decryptPassword(config) }
  }

  async getConfigForTest() {
    const config = await configModel.get()
    if (!config) throw new AppError('Simpan konfigurasi SQL Server terlebih dahulu.')
    return { ...config, password: decryptPassword(config) }
  }
}

export { validateQuery }
