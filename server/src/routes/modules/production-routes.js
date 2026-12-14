import { Router } from 'express'
import { MachineController } from '../../controllers/machine-controller.js'
import { ProductionController } from '../../controllers/production-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/require-role.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const productions = new ProductionController()
const machines = new MachineController()

router.post('/productions/get-data', authenticate, asyncHandler(productions.getDataFromAx))
router.post('/productions/scan', authenticate, asyncHandler(productions.scan))
router.get('/productions', authenticate, asyncHandler(productions.lookup))
router.get('/productions/:id/operations', authenticate, asyncHandler(productions.operations))
router.get('/productions/:id', authenticate, asyncHandler(productions.find))
router.post('/machines/scan', authenticate, asyncHandler(machines.scan))
router.get('/admin/productions', authenticate, requireRole('admin'), asyncHandler(productions.listAll))
router.get('/admin/production-routes', authenticate, requireRole('admin'), asyncHandler(productions.listRoutes))
router.get('/admin/machines', authenticate, requireRole('admin'), asyncHandler(machines.listAll))
router.post('/admin/machines', authenticate, requireRole('admin'), asyncHandler(machines.create))
router.put('/admin/machines/:id', authenticate, requireRole('admin'), asyncHandler(machines.update))
router.delete('/admin/machines/:id', authenticate, requireRole('admin'), asyncHandler(machines.remove))

export default router
