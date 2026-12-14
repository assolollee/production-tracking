import { Router } from 'express'
import { TransactionController } from '../../controllers/transaction-controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { asyncHandler } from '../../utils/async-handler.js'

const router = Router()
const transactions = new TransactionController()

router.get('/transactions', authenticate, asyncHandler(transactions.list))
router.post('/transactions', authenticate, asyncHandler(transactions.create))
router.put('/transactions/:id', authenticate, asyncHandler(transactions.update))
router.delete('/transactions/:id', authenticate, asyncHandler(transactions.remove))

export default router
