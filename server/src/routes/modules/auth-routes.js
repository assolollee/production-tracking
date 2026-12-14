import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { AuthController } from '../../controllers/auth-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const auth = new AuthController()
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false })

router.get('/health', (_request, response) => response.json({ status: 'ok' }))
router.get('/auth/shifts', asyncHandler(auth.shifts))
router.post('/auth/login', loginLimiter, asyncHandler(auth.login))
router.get('/auth/me', authenticate, asyncHandler(auth.me))

export default router
