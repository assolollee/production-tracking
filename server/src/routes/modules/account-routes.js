import { Router } from 'express'
import { AccountController } from '../../controllers/account-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/require-role.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const accounts = new AccountController()

router.get('/accounts', authenticate, requireRole('admin'), asyncHandler(accounts.list))
router.post('/accounts', authenticate, requireRole('admin'), asyncHandler(accounts.create))
router.put('/accounts/:id', authenticate, requireRole('admin'), asyncHandler(accounts.update))
router.put('/accounts/:id/password', authenticate, requireRole('admin'), asyncHandler(accounts.resetPassword))

export default router
