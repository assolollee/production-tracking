import { AuthService } from '../services/auth-service.js'

const authService = new AuthService()

export class AuthController {
  shifts = async (_request, response) => {
    response.json({ shifts: await authService.listShifts() })
  }

  login = async (request, response) => {
    response.json(await authService.login(request.body))
  }

  me = async (request, response) => {
    response.json({ user: await authService.currentUser(request.user) })
  }
}
