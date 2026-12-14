import { AxSqlServerClient } from '../services/ax-sqlserver-client.js'
import { AxSqlServerConfigService } from '../services/ax-sqlserver-config-service.js'

const configService = new AxSqlServerConfigService()
const sqlServerClient = new AxSqlServerClient()

export class AxSqlServerConfigController {
  get = async (_request, response) => {
    response.json({ config: await configService.getSettings() })
  }

  save = async (request, response) => {
    response.json({ config: await configService.saveSettings(request.body) })
  }

  testConnection = async (_request, response) => {
    const config = await configService.getConfigForTest()
    await sqlServerClient.testConnection(config)
    response.json({ message: 'Koneksi SQL Server berhasil.' })
  }
}
