import { AccountService } from '../services/account-service.js'

const accountService = new AccountService()

export class AccountController {
  list = async (_request, response) => {
    response.json(await accountService.list())
  }

  create = async (request, response) => {
    response.status(201).json({ account: await accountService.create(request.body) })
  }

  update = async (request, response) => {
    response.json({ account: await accountService.update(request.params.id, request.body, request.user.sub) })
  }

  resetPassword = async (request, response) => {
    await accountService.resetPassword(request.params.id, request.body.password)
    response.json({ message: 'Password akun berhasil direset.' })
  }
}
