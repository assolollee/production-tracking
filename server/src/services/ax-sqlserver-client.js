import sql from 'mssql'
import { AppError } from '../utils/app-error.js'
import { normalizeAxProduction } from './ax-production-client.js'
import { validateQuery } from './ax-sqlserver-config-service.js'

function connectionConfig(config) {
  return {
    server: config.server,
    port: config.port,
    database: config.databaseName,
    user: config.username,
    password: config.password,
    options: {
      encrypt: config.encrypt,
      trustServerCertificate: config.trustServerCertificate,
      connectTimeout: 10000,
      requestTimeout: 15000,
    },
    pool: { max: 1, min: 0, idleTimeoutMillis: 10000 },
  }
}

async function withConnection(config, action) {
  const connection = new sql.ConnectionPool(connectionConfig(config))
  try {
    await connection.connect()
    return await action(connection)
  } catch (error) {
    if (error instanceof AppError) throw error
    console.error('SQL Server operation failed:', error.code ?? error.name)
    throw new AppError('SQL Server gagal menjalankan permintaan. Periksa koneksi, hak akses, dan query yang dikonfigurasi.', 502)
  } finally {
    if (connection.connected) await connection.close()
  }
}

export function normalizeSqlServerRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new AppError('Query SQL Server tidak menemukan data untuk Production ID tersebut.', 404)
  }
  return normalizeAxProduction({ ...rows[0], productionRoute: rows })
}

export class AxSqlServerClient {
  async testConnection(config) {
    return withConnection(config, async (connection) => {
      await connection.request().query('SELECT 1 AS connected')
      return true
    })
  }

  async fetchProductionRoute(productionId, config) {
    const queryText = validateQuery(config.queryText)
    return withConnection(config, async (connection) => {
      const result = await connection.request()
        .input('productionId', sql.VarChar(80), productionId)
        .query(queryText)
      return normalizeSqlServerRows(result.recordset)
    })
  }
}
