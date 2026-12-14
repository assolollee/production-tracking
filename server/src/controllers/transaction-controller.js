import { TransactionService } from '../services/transaction-service.js'

const transactionService = new TransactionService()

export class TransactionController {
  list = async (request, response) => {
    response.json({ transactions: await transactionService.list(request.query) })
  }

  create = async (request, response) => {
    response.status(201).json({ transaction: await transactionService.save(request.body, request.user) })
  }

  update = async (request, response) => {
    response.json({ transaction: await transactionService.save(request.body, request.user, request.params.id) })
  }

  remove = async (request, response) => {
    response.json(await transactionService.remove(request.params.id, request.user))
  }
}
