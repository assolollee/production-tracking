import { Router } from 'express'
import { JobcardController } from '../../controllers/jobcard-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/require-role.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const jobcards = new JobcardController()

router.get('/jobcards', authenticate, requireRole('admin'), asyncHandler(jobcards.list))
router.post('/jobcards', authenticate, requireRole('admin'), asyncHandler(jobcards.create))
router.put('/jobcards/:rowKey', authenticate, requireRole('admin'), asyncHandler(jobcards.update))
router.delete('/jobcards/:rowKey', authenticate, requireRole('admin'), asyncHandler(jobcards.delete))

export default router
