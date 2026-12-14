import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pool } from './config/database.js'
import { errorHandler } from './middleware/error-handler.js'
import apiRoutes from './routes/api-routes.js'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  throw new Error('JWT_SECRET must be configured with at least 24 characters.')
}

const app = express()
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '32kb' }))
app.use('/api', apiRoutes)
app.use((_request, response) => response.status(404).json({ message: 'Endpoint tidak ditemukan.' }))
app.use(errorHandler)

const port = Number(process.env.PORT ?? 4000)
const server = app.listen(port, () => console.log(`Production Tracking API listening on port ${port}`))

async function shutdown() {
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
