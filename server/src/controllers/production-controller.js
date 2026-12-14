import { ProductionService } from '../services/production-service.js'

const productionService = new ProductionService()

export class ProductionController {
  scan = async (request, response) => {
    response.json({ production: await productionService.scan(request.body.qrPayload) })
  }

  getDataFromAx = async (request, response) => {
    response.json({
      production: await productionService.getDataFromAx(request.body.productionId, request.body.qrPayload),
    })
  }

  find = async (request, response) => {
    response.json({ production: await productionService.findById(request.params.id) })
  }

  lookup = async (request, response) => {
    response.json({ productions: await productionService.lookup(request.query.search) })
  }

  operations = async (request, response) => {
    response.json({ operations: await productionService.operations(request.params.id) })
  }

  listAll = async (_request, response) => {
    response.json({ productions: await productionService.listAll() })
  }

  listRoutes = async (_request, response) => {
    response.json({ routes: await productionService.listRoutes() })
  }
}
