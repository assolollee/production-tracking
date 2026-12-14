import { Router } from 'express'
import { AxSqlServerConfigController } from '../../controllers/ax-sqlserver-config-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/require-role.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const axSqlServerConfig = new AxSqlServerConfigController()

router.get('/settings/ax-sqlserver', authenticate, requireRole('admin'), asyncHandler(axSqlServerConfig.get))
router.put('/settings/ax-sqlserver', authenticate, requireRole('admin'), asyncHandler(axSqlServerConfig.save))
router.post('/settings/ax-sqlserver/test-connection', authenticate, requireRole('admin'), asyncHandler(axSqlServerConfig.testConnection))

export default router
