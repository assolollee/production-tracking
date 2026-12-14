import { JobcardModel } from '../models/jobcard-model.js'
import { AppError } from '../utils/app-error.js'

const jobcardModel = new JobcardModel()

function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(`${field} wajib diisi.`)
  const text = value.trim()
  if (text.length > maxLength) throw new AppError(`${field} maksimal ${maxLength} karakter.`)
  return text
}

function optionalText(value, field, maxLength) {
  if (value == null || value === '') return null
  if (typeof value !== 'string') throw new AppError(`${field} tidak valid.`)
  const text = value.trim()
  if (text.length > maxLength) throw new AppError(`${field} maksimal ${maxLength} karakter.`)
  return text || null
}

function validateDate(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(`${field} harus menggunakan format tanggal yang valid.`)
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(`${field} harus menggunakan format tanggal yang valid.`)
  }
  return value
}

function validateTime(value, field) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw new AppError(`${field} harus menggunakan format waktu yang valid.`)
  }
  return value
}

function normalizeJobcard(data) {
  if (!data || typeof data !== 'object') throw new AppError('Data jobcard tidak valid.')
  const fromDate = validateDate(data.fromDate, 'FromDate')
  const toDate = validateDate(data.toDate, 'ToDate')
  const fromTime = validateTime(data.fromTime, 'FromTime')
  const toTime = validateTime(data.toTime, 'ToTime')
  if (`${toDate}T${toTime}` < `${fromDate}T${fromTime}`) {
    throw new AppError('Waktu selesai tidak boleh lebih awal daripada waktu mulai.')
  }
  const quantity = Number(data.quantity)
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 3.402823466e38) {
    throw new AppError('Quantity harus berupa angka lebih besar dari 0.')
  }

  return {
    prodId: requiredText(data.prodId, 'ProdId', 50),
    fromDate,
    toDate,
    fromTime,
    toTime,
    jobId: requiredText(data.jobId, 'JobId', 50),
    operationNo: requiredText(data.operationNo, 'OprNum', 50),
    oprId: optionalText(data.oprId, 'OprId', 30),
    oprName: optionalText(data.oprName, 'OprName', 50),
    nextOperationNo: optionalText(data.nextOperationNo, 'OprNumNext', 50),
    workCenterId: requiredText(data.workCenterId, 'WrkCtrId', 50),
    resourceGroupId: requiredText(data.resourceGroupId, 'ResourceGroupID', 50),
    quantity,
    note: optionalText(data.note, 'Note', 100),
  }
}

function validateRowKey(rowKey) {
  if (typeof rowKey !== 'string' || !/^\(\d+,\d+\)$/.test(rowKey)) {
    throw new AppError('Identitas baris jobcard tidak valid.')
  }
}

function validateExpectedRow(rowKey, expected) {
  if (!expected || typeof expected !== 'object' || expected.rowKey !== rowKey) {
    throw new AppError('Data jobcard berubah. Muat ulang daftar sebelum mengedit.')
  }
}

export class JobcardService {
  list() {
    return jobcardModel.list()
  }

  create(data) {
    return jobcardModel.create(normalizeJobcard(data))
  }

  async update(rowKey, body) {
    validateRowKey(rowKey)
    validateExpectedRow(rowKey, body?.expected)
    const updated = await jobcardModel.update(rowKey, body.expected, normalizeJobcard(body))
    if (!updated) throw new AppError('Baris jobcard berubah atau sudah diproses AX. Muat ulang daftar.', 409)
    return updated
  }

  async delete(rowKey, expected) {
    validateRowKey(rowKey)
    validateExpectedRow(rowKey, expected)
    const deleted = await jobcardModel.delete(rowKey, expected)
    if (!deleted) throw new AppError('Baris jobcard berubah atau sudah diproses AX. Muat ulang daftar.', 409)
  }
}
