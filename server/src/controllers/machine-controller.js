import { MachineService } from '../services/machine-service.js'

const machineService = new MachineService()

export class MachineController {
  scan = async (request, response) => {
    response.json({ machine: await machineService.scan(request.body.qrPayload) })
  }

  listAll = async (_request, response) => {
    response.json({ machines: await machineService.listAll() })
  }

  create = async (request, response) => {
    response.status(201).json({ machine: await machineService.create(request.body) })
  }

  update = async (request, response) => {
    response.json({ machine: await machineService.update(request.params.id, request.body) })
  }

  remove = async (request, response) => {
    response.json(await machineService.remove(request.params.id))
  }
}
