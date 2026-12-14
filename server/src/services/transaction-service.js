import { MachineModel } from '../models/machine-model.js'
import { ProductionModel } from '../models/production-model.js'
import { TransactionModel } from '../models/transaction-model.js'
import { AppError } from '../utils/app-error.js'

const transactionModel = new TransactionModel()
const productionModel = new ProductionModel()
const machineModel = new MachineModel()

export class TransactionService {
  list(filters = {}) {
    const hasProductionId = filters.productionId !== undefined
    const hasOperationId = filters.operationId !== undefined
    if (!hasProductionId && !hasOperationId) return transactionModel.list()
    if (typeof filters.productionId !== 'string' || typeof filters.operationId !== 'string') {
      throw new AppError('Production ID dan Operation ID wajib diisi bersama.')
    }

    const productionId = filters.productionId.trim()
    const operationId = filters.operationId.trim()
    if (!productionId || !operationId) {
      throw new AppError('Production ID dan Operation ID wajib diisi bersama.')
    }
    return transactionModel.list({ productionId, operationId })
  }

  async save(data, actor, id) {
    if (id && actor.role !== 'admin') {
      const current = await transactionModel.findById(id)
      if (!current) throw new AppError('Transaksi tidak ditemukan.', 404)
      if (current.userId !== actor.sub) {
        throw new AppError('Anda hanya dapat mengedit transaksi yang dibuat oleh akun Anda.', 403)
      }
    }
    if (!data.productionId || !data.machineId || !data.operationNo || !data.startAt || !data.endAt) {
      throw new AppError('Produksi, mesin, operation, waktu mulai, dan waktu selesai wajib diisi.')
    }
    const start = new Date(data.startAt)
    const end = new Date(data.endAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new AppError('Format tanggal proses tidak valid.')
    if (end < start) throw new AppError('Waktu selesai tidak boleh lebih awal daripada waktu mulai.')
    const quantity = Number(data.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) throw new AppError('Qty proses harus lebih besar dari 0.')
    if (!id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.idempotencyKey ?? '')) {
      throw new AppError('Kunci transaksi tidak valid. Muat ulang form lalu coba kembali.')
    }
    const notes = typeof data.notes === 'string' ? data.notes.trim() : ''
    if (notes.length > 100) throw new AppError('Catatan maksimal 100 karakter agar dapat dikirim ke AX.')
    const qrPayload = typeof data.qrPayload === 'string' ? data.qrPayload.trim() : ''
    if (!qrPayload) throw new AppError('QR kartu produksi wajib disertakan.')

    const [production, machine, validOperation] = await Promise.all([
      productionModel.findById(data.productionId),
      machineModel.findById(data.machineId),
      productionModel.hasOperation(data.productionId, data.operationNo),
    ])
    if (!production) throw new AppError('Data produksi tidak ditemukan.', 404)
    if (!machine) throw new AppError('Mesin tidak terdaftar atau tidak aktif.', 404)
    if (!validOperation) throw new AppError('Operation tidak terdaftar pada route produksi ini.')
    if (!id) {
      const currentStep = production.route.find((step) => step.operationNo === data.operationNo)
      if (currentStep?.completed) {
        throw new AppError(`Operation ${data.operationNo} untuk produksi ini sudah pernah diinput.`, 409)
      }
    }
    const routeIndex = production.route.findIndex((step) => step.operationNo === data.operationNo)
    const route = production.route[routeIndex]
    const nextOperationNo = production.route[routeIndex + 1]?.operationNo
    if (route.machineGroup.toLowerCase() !== machine.group.toLowerCase()) {
      throw new AppError(`Operation ${data.operationNo} harus menggunakan mesin group ${route.machineGroup}.`)
    }
    if (route.machineId && route.machineId !== machine.id) {
      throw new AppError(`Operation ${data.operationNo} harus menggunakan mesin ${route.machineId}.`)
    }
    const jobcardFields = [
      ['ProdId', production.productionNo, 50],
      ['JobId', production.jobNo, 50],
      ['OprNum', data.operationNo, 50],
      ['OprNumNext', nextOperationNo, 50],
      ['WrkCtrId', machine.id, 50],
      ['ResourceGroupID', machine.group, 50],
      ['Note', notes, 100],
    ]
    for (const [field, value, maxLength] of jobcardFields) {
      if (value && value.length > maxLength) {
        throw new AppError(`Kolom ${field} pada jobcard maksimal ${maxLength} karakter.`)
      }
    }
    const transactionData = {
      productionId: production.id,
      machineId: machine.id,
      operationNo: data.operationNo,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      quantity,
      notes,
      qrPayload,
      idempotencyKey: data.idempotencyKey,
    }
    const result = id
      ? await transactionModel.update(id, transactionData, actor)
      : await transactionModel.create(transactionData, actor)
    if (!result) throw new AppError('Transaksi tidak ditemukan.', 404)
    return result
  }

  async remove(id, actor) {
    const existing = await transactionModel.findById(id)
    if (!existing) throw new AppError('Transaksi tidak ditemukan.', 404)
    if (actor.role !== 'admin' && existing.userId !== actor.sub) {
      throw new AppError('Anda tidak memiliki izin menghapus transaksi operator lain.', 403)
    }
    return transactionModel.softDelete(id, actor)
  }
}
