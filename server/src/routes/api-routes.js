import { Router } from 'express'
import accountRoutes from './modules/account-routes.js'
import authRoutes from './modules/auth-routes.js'
import jobcardRoutes from './modules/jobcard-routes.js'
import productionRoutes from './modules/production-routes.js'
import settingsRoutes from './modules/settings-routes.js'
import transactionRoutes from './modules/transaction-routes.js'

const router = Router()

router.use(authRoutes)
router.use(accountRoutes)
router.use(settingsRoutes)
router.use(jobcardRoutes)
router.use(productionRoutes)
router.use(transactionRoutes)

export default router
