import { ProductionModel } from '../models/production-model.js'
import { AxProductionClient } from './ax-production-client.js'
import { AxSqlServerClient } from './ax-sqlserver-client.js'
import { AxSqlServerConfigService } from './ax-sqlserver-config-service.js'
import { AppError } from '../utils/app-error.js'

const productionModel = new ProductionModel()
const axProductionClient = new AxProductionClient()
const axSqlServerClient = new AxSqlServerClient()
const axSqlServerConfig = new AxSqlServerConfigService()

export class ProductionService {
  async getDataFromAx(productionId, qrPayload) {
    if (typeof productionId !== 'string' || !productionId.trim()) {
      throw new AppError('Production ID hasil scan wajib diisi.')
    }
    if (typeof qrPayload !== 'string' || !qrPayload.trim()) {
      throw new AppError('QR kartu produksi wajib disertakan.')
    }
    const scannedId = qrPayload.split(';')[0]?.trim()
    if (scannedId !== productionId.trim()) {
      throw new AppError('Production ID tidak sesuai dengan QR kartu yang discan.')
    }

    const jobcardProduction = await productionModel.findJobcardProduction(scannedId)
    if (jobcardProduction) {
      return productionModel.syncFromJobcard(jobcardProduction, qrPayload.trim())
    }

    const sqlConfig = await axSqlServerConfig.getEnabledConfig()
    const data = sqlConfig
      ? await axSqlServerClient.fetchProductionRoute(scannedId, sqlConfig)
      : await axProductionClient.fetchProductionRoute(scannedId)
    if (data.productionNo !== scannedId) {
      throw new AppError('Query SQL Server mengembalikan Production ID yang berbeda dari QR.', 502)
    }
    return productionModel.syncFromAx(data, qrPayload.trim())
  }

  async scan(qrPayload) {
    if (typeof qrPayload !== 'string' || !qrPayload.trim()) throw new AppError('QR kartu produksi wajib diisi.')
    const production = await productionModel.findByQr(qrPayload.trim())
    if (!production) throw new AppError('Kartu produksi tidak ditemukan atau tidak aktif.', 404)
    return production
  }

  async findById(id) {
    const production = await productionModel.findById(id)
    if (!production) throw new AppError('Data produksi tidak ditemukan.', 404)
    return production
  }

  lookup(search) {
    if (typeof search !== 'string' || !search.trim()) return []
    return productionModel.lookup(search.trim())
  }

  operations(productionId) {
    if (typeof productionId !== 'string' || !productionId.trim()) {
      throw new AppError('Production ID wajib diisi.')
    }
    return productionModel.operations(productionId.trim())
  }

  listAll() {
    return productionModel.listAll()
  }

  listRoutes() {
    return productionModel.listRoutes()
  }
}
