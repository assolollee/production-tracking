import { AppError } from '../utils/app-error.js'

function normalizedKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function field(source, ...keys) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined
  const entries = Object.entries(source)
  for (const key of keys) {
    const match = entries.find(([name]) => normalizedKey(name) === normalizedKey(key))
    if (match) return match[1]
  }
  return undefined
}

function requiredText(source, label, ...keys) {
  const value = field(source, ...keys)
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new AppError(`Response AX tidak memiliki field ${label}.`, 502)
  }
  const text = String(value).trim()
  if (!text) throw new AppError(`Response AX tidak memiliki field ${label}.`, 502)
  return text
}

function normalizeRoute(source, index) {
  const operationNo = requiredText(source, 'Operation Number', 'operationNumber', 'operationNo')
  const machineGroup = requiredText(source, 'Resource groupID', 'resourceGroupId', 'resourceGroup', 'machineGroup')
  const machineId = requiredText(source, 'Mesin ID', 'machineId', 'machineID', 'Mesin ID')
  const machineName = field(source, 'machineName', 'Mesin Name')
  return {
    operationNo,
    machineGroup,
    machineId,
    machineName: typeof machineName === 'string' && machineName.trim() ? machineName.trim() : machineId,
    sequence: index + 1,
  }
}

export function normalizeAxProduction(payload) {
  const root = field(payload, 'data', 'result') ?? payload
  const production = field(root, 'production', 'header') ?? root
  const routeRows = field(root, 'productionRoute', 'routes', 'route')
    ?? field(production, 'productionRoute', 'routes', 'route')
  if (!Array.isArray(routeRows) || routeRows.length === 0) {
    throw new AppError('Response AX tidak memiliki production route.', 502)
  }

  const combinedDoJob = field(production, 'noDoJob', 'doJob', 'No. DO / Job')
  const jobNo = field(production, 'jobNo') ?? combinedDoJob
  const doNo = field(production, 'doNo') ?? combinedDoJob
  const quantityValue = field(production, 'orderQty', 'orderQuantity')
  const orderQty = typeof quantityValue === 'string'
    ? Number(quantityValue.replace(/,/g, '').trim())
    : Number(quantityValue)
  if (!Number.isFinite(orderQty) || orderQty < 0) {
    throw new AppError('Response AX memiliki Order Qty yang tidak valid.', 502)
  }

  const routes = routeRows.map(normalizeRoute)
  if (new Set(routes.map((route) => route.operationNo)).size !== routes.length) {
    throw new AppError('Response AX memiliki Operation Number duplikat.', 502)
  }

  return {
    productionNo: requiredText(production, 'Production ID', 'productionId', 'productionNo'),
    jobNo: requiredText({ value: jobNo }, 'No. DO / Job', 'value'),
    doNo: requiredText({ value: doNo }, 'No. DO / Job', 'value'),
    motif: requiredText(production, 'Motif', 'motif'),
    color: requiredText(production, 'Warna', 'color', 'warna'),
    buyer: requiredText(production, 'Buyer', 'buyer'),
    construction: requiredText(production, 'Konstruksi', 'construction', 'konstruksi'),
    orderQty,
    route: routes,
  }
}

export class AxProductionClient {
  async fetchProductionRoute(productionId) {
    const endpoint = process.env.AX_PRODUCTION_ROUTE_URL
    if (!endpoint) throw new AppError('AX_PRODUCTION_ROUTE_URL belum dikonfigurasi.', 503)

    let url
    try {
      url = new URL(endpoint)
    } catch {
      throw new AppError('AX_PRODUCTION_ROUTE_URL bukan URL yang valid.', 500)
    }
    url.searchParams.set(process.env.AX_PRODUCTION_ID_PARAM || 'productionId', productionId)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    let response
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
    } catch (error) {
      if (error.name === 'AbortError') throw new AppError('AX tidak merespons dalam 15 detik.', 504)
      throw new AppError('Tidak dapat terhubung ke server AX.', 502)
    } finally {
      clearTimeout(timeout)
    }

    if (!response.ok) throw new AppError(`Server AX mengembalikan HTTP ${response.status}.`, 502)

    let payload
    try {
      payload = await response.json()
    } catch {
      throw new AppError('Response AX bukan JSON yang valid.', 502)
    }
    return normalizeAxProduction(payload)
  }
}
