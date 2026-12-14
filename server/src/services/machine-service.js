import { MachineModel } from '../models/machine-model.js'
import { AppError } from '../utils/app-error.js'

const machineModel = new MachineModel()

export class MachineService {
  async scan(qrPayload) {
    if (typeof qrPayload !== 'string' || !qrPayload.trim()) throw new AppError('QR mesin wajib diisi.')
    const machine = await machineModel.findByQr(qrPayload.trim())
    if (!machine) throw new AppError('Mesin tidak terdaftar, tidak aktif, atau format QR bukan group;machine-id.', 404)
    return machine
  }

  listAll() {
    return machineModel.listAll()
  }

  async create(payload) {
    const id = typeof payload?.id === 'string' ? payload.id.trim() : ''
    const resourceGroup = typeof payload?.resourceGroup === 'string' ? payload.resourceGroup.trim() : ''
    const name = typeof payload?.name === 'string' ? payload.name.trim() : ''
    const active = payload?.active !== false
    if (!id || !resourceGroup || !name) {
      throw new AppError('ID Mesin, Resource Group, dan Nama Mesin wajib diisi.')
    }
    try {
      return await machineModel.create({ id, resourceGroup, name, active })
    } catch (error) {
      if (error?.code === '23505') throw new AppError('ID Mesin sudah terdaftar.', 409)
      throw error
    }
  }

  async update(id, payload) {
    const machineId = typeof id === 'string' ? id.trim() : ''
    const resourceGroup = typeof payload?.resourceGroup === 'string' ? payload.resourceGroup.trim() : ''
    const name = typeof payload?.name === 'string' ? payload.name.trim() : ''
    const active = payload?.active !== false
    if (!machineId || !resourceGroup || !name) {
      throw new AppError('ID Mesin, Resource Group, dan Nama Mesin wajib diisi.')
    }
    const updated = await machineModel.update(machineId, { resourceGroup, name, active })
    if (!updated) throw new AppError('Mesin tidak ditemukan.', 404)
    return updated
  }

  async remove(id) {
    const machineId = typeof id === 'string' ? id.trim() : ''
    if (!machineId) throw new AppError('ID Mesin wajib diisi.')
    try {
      const deleted = await machineModel.remove(machineId)
      if (!deleted) throw new AppError('Mesin tidak ditemukan.', 404)
      return { deleted: true }
    } catch (error) {
      if (error?.code === '23503') {
        throw new AppError('Mesin sudah digunakan pada transaksi dan tidak dapat dihapus.', 409)
      }
      throw error
    }
  }
}
