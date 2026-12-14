import { JobcardService } from '../services/jobcard-service.js'

const jobcardService = new JobcardService()

export class JobcardController {
  list = async (_request, response) => {
    response.json({ jobcards: await jobcardService.list() })
  }

  create = async (request, response) => {
    response.status(201).json({ jobcard: await jobcardService.create(request.body) })
  }

  update = async (request, response) => {
    response.json({ jobcard: await jobcardService.update(request.params.rowKey, request.body) })
  }

  delete = async (request, response) => {
    await jobcardService.delete(request.params.rowKey, request.body?.expected)
    response.json({ message: 'Jobcard berhasil dihapus.' })
  }
}
