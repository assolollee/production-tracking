import { pool } from '../config/database.js'
import { AppError } from '../utils/app-error.js'

function requiredJobcardText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`Data jobcard tidak memiliki ${field}.`)
  }
  return value.trim()
}

export function normalizeJobcardProduction(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null

  const first = rows[0]
  const productionNo = requiredJobcardText(first.productionNo, 'Production ID')
  const jobNo = typeof first.jobNo === 'string' && first.jobNo.trim() ? first.jobNo.trim() : productionNo
  const rawOrderQty = first.orderQty
  const orderQty = Number(rawOrderQty)
  if (rawOrderQty == null || rawOrderQty === '' || !Number.isFinite(orderQty) || orderQty < 0) {
    throw new AppError('Quantity pada jobcard tidak valid.')
  }

  const route = rows.map((row, index) => {
    const operationId = typeof row.operationId === 'string' && row.operationId.trim() ? row.operationId.trim() : null
    const operationName = typeof row.operationName === 'string' && row.operationName.trim() ? row.operationName.trim() : null
    const operationNo = requiredJobcardText(row.operationNo, 'Operation Number')
    const nextOperationNo = typeof row.nextOperationNo === 'string' && row.nextOperationNo.trim() ? row.nextOperationNo.trim() : null
    const machineGroup = requiredJobcardText(row.machineGroup, 'ResourceGroupID')
    const machineId = typeof row.machineId === 'string' && row.machineId.trim() ? row.machineId.trim() : null
    return {
      operationId,
      operationName,
      operationNo,
      nextOperationNo,
      machineGroup,
      machineId,
      machineName: typeof row.machineName === 'string' && row.machineName.trim()
        ? row.machineName.trim()
        : machineId ?? machineGroup,
      sequence: index + 1,
    }
  })

  return {
    productionNo,
    jobNo,
    doNo: jobNo,
    motif: '-',
    color: '-',
    buyer: '-',
    construction: '-',
    orderQty,
    route,
  }
}

export class ProductionModel {
  async syncFromAx(data, qrPayload) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const savedProduction = await client.query(
        `INSERT INTO productions
          (production_no, do_no, motif, color, buyer, construction, order_qty, qr_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (production_no) DO UPDATE SET
          do_no=EXCLUDED.do_no, motif=EXCLUDED.motif,
          color=EXCLUDED.color, buyer=EXCLUDED.buyer, construction=EXCLUDED.construction,
          order_qty=EXCLUDED.order_qty, qr_payload=EXCLUDED.qr_payload, active=TRUE
         RETURNING id`,
        [data.productionNo, data.doNo, data.motif, data.color, data.buyer, data.construction, data.orderQty, qrPayload],
      )
      const productionId = savedProduction.rows[0].id
      await client.query('DELETE FROM production_proses WHERE production_id = $1', [productionId])
      for (const route of data.route) {
        await client.query(
          `INSERT INTO production_proses
            (production_id, operation_no, machine_id, resource_group, operation_id, operation_name, operation_no_next, job_no)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            productionId,
            route.operationNo,
            route.machineId ?? null,
            route.machineGroup ?? null,
            route.operationId ?? null,
            route.operationName ?? null,
            route.nextOperationNo ?? null,
            route.jobNo ?? data.jobNo ?? null,
          ],
        )
      }
      const production = await this.findById(productionId, client)
      await client.query('COMMIT')
      return production
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async syncFromJobcard(data, qrPayload) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const savedProduction = await client.query(
        `INSERT INTO productions
          (production_no, do_no, motif, color, buyer, construction, order_qty, qr_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (production_no) DO UPDATE SET
          do_no = COALESCE(NULLIF(productions.do_no, ''), EXCLUDED.do_no),
          motif = COALESCE(NULLIF(productions.motif, ''), EXCLUDED.motif),
          color = COALESCE(NULLIF(productions.color, ''), EXCLUDED.color),
          buyer = COALESCE(NULLIF(productions.buyer, ''), EXCLUDED.buyer),
          construction = COALESCE(NULLIF(productions.construction, ''), EXCLUDED.construction),
          order_qty = CASE WHEN productions.order_qty <= 0 THEN EXCLUDED.order_qty ELSE productions.order_qty END,
          qr_payload = EXCLUDED.qr_payload,
          active = TRUE
         RETURNING id`,
        [data.productionNo, data.doNo, data.motif, data.color, data.buyer, data.construction, data.orderQty, qrPayload],
      )
      const productionId = savedProduction.rows[0].id
      await client.query('DELETE FROM production_proses WHERE production_id = $1', [productionId])
      for (const route of data.route) {
        await client.query(
          `INSERT INTO production_proses
            (production_id, operation_no, machine_id, resource_group, operation_id, operation_name, operation_no_next, job_no)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            productionId,
            route.operationNo,
            route.machineId ?? null,
            route.machineGroup ?? null,
            route.operationId ?? null,
            route.operationName ?? null,
            route.nextOperationNo ?? null,
            route.jobNo ?? data.jobNo ?? null,
          ],
        )
      }
      const production = await this.findById(productionId, client)
      await client.query('COMMIT')
      return production
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async findByQr(qrPayload) {
    const result = await pool.query(
      `SELECT * FROM productions
       WHERE active = TRUE AND (qr_payload = $1 OR production_no = $2 OR production_no = $3)`,
      [qrPayload, qrPayload.split(';')[0]?.trim(), qrPayload.trim()],
    )
    return this.withRoute(result.rows[0])
  }

  async findByProductionNo(productionNo) {
    const result = await pool.query(
      'SELECT * FROM productions WHERE production_no = $1 AND active = TRUE',
      [productionNo],
    )
    return this.withRoute(result.rows[0])
  }

  async findJobcardProduction(productionNo) {
    const result = await pool.query(
      `SELECT DISTINCT ON (jc."OprNum")
         BTRIM(jc."ProdId") AS "productionNo",
         BTRIM(jc."JobId") AS "jobNo",
         NULLIF(BTRIM(jc."OprId"), '') AS "operationId",
         NULLIF(BTRIM(jc."OprName"), '') AS "operationName",
         NULLIF(BTRIM(jc."OprNum"), '') AS "operationNo",
         NULLIF(BTRIM(jc."OprNumNext"), '') AS "nextOperationNo",
         NULLIF(BTRIM(jc."ResourceGroupID"), '') AS "machineGroup",
         NULLIF(BTRIM(jc."WrkCtrId"), '') AS "machineId",
         COALESCE(NULLIF(m.name, ''), NULLIF(BTRIM(jc."WrkCtrId"), '')) AS "machineName",
         jc."Quantity"::float AS "orderQty"
       FROM public.jobcard jc
       LEFT JOIN machines m ON m.id = BTRIM(jc."WrkCtrId")
       WHERE BTRIM(jc."ProdId") = $1
         AND NULLIF(BTRIM(jc."OprNum"), '') IS NOT NULL
       ORDER BY jc."OprNum", jc.ctid`,
      [productionNo],
    )
    return normalizeJobcardProduction(result.rows)
  }

  async lookup(search) {
    const result = await pool.query(
      `SELECT id, production_no AS "productionNo"
       FROM productions
       WHERE active = TRUE AND (production_no ILIKE $1 OR id::text ILIKE $1)
       ORDER BY production_no
       LIMIT 20`,
      [`%${search}%`],
    )
    return result.rows
  }

  async operations(productionId) {
    const result = await pool.query(
      `SELECT r.operation_no AS "operationNo",
              r.operation_id AS "operationId",
              r.operation_name AS "operationName"
       FROM productions p
       JOIN production_proses r ON r.production_id = p.id
       WHERE p.active = TRUE AND (p.id::text = $1 OR p.production_no = $1)
       ORDER BY r.operation_no`,
      [productionId],
    )
    return result.rows
  }

  async findById(id, client = pool) {
    const result = await client.query('SELECT * FROM productions WHERE id = $1 AND active = TRUE', [id])
    return this.withRoute(result.rows[0], client)
  }

  async withRoute(production, client = pool) {
    if (!production) return null
    const [routes, completedResult] = await Promise.all([
      client.query(
        `SELECT pr.operation_id, pr.operation_name, pr.operation_no, pr.operation_no_next, pr.job_no, pr.machine_id,
                COALESCE(NULLIF(pr.resource_group, ''), m.resource_group, '') AS machine_group,
                COALESCE(m.name, pr.machine_id, '') AS machine_name
         FROM production_proses pr
         LEFT JOIN machines m ON m.id = pr.machine_id
         WHERE pr.production_id = $1
         ORDER BY pr.operation_no`,
        [production.id],
      ),
      client.query(
        'SELECT DISTINCT operation_no FROM transactions WHERE production_id = $1 AND deleted_at IS NULL',
        [production.id],
      ),
    ])
    const completedSet = new Set(completedResult.rows.map((row) => row.operation_no))
    return {
      id: production.id,
      productionNo: production.production_no,
      jobNo: routes.rows[0]?.job_no ?? production.production_no,
      doNo: production.do_no,
      motif: production.motif,
      color: production.color,
      buyer: production.buyer,
      construction: production.construction,
      orderQty: Number(production.order_qty),
      route: routes.rows.map((route) => ({
        operationId: route.operation_id,
        operationName: route.operation_name,
        operationNo: route.operation_no,
        nextOperationNo: route.operation_no_next,
        jobNo: route.job_no,
        machineGroup: route.machine_group,
        machineId: route.machine_id,
        machineName: route.machine_name,
        completed: completedSet.has(route.operation_no),
      })),
    }
  }

  async hasOperation(productionId, operationNo) {
    const result = await pool.query(
      'SELECT 1 FROM production_proses WHERE production_id = $1 AND operation_no = $2',
      [productionId, operationNo],
    )
    return result.rowCount > 0
  }

  async listAll() {
    const result = await pool.query(
      `SELECT p.id, p.production_no AS "productionNo", p.do_no AS "doNo",
              p.motif, p.color, p.buyer, p.construction,
              p.order_qty::float AS "orderQty", p.active,
              COUNT(pr.id)::int AS "routeCount"
       FROM productions p
       LEFT JOIN production_proses pr ON pr.production_id = p.id
       GROUP BY p.id
       ORDER BY p.production_no DESC`,
    )
    return result.rows
  }

  async listRoutes() {
    const result = await pool.query(
      `SELECT pr.id, pr.production_id AS "productionId", p.production_no AS "productionNo",
              pr.operation_no AS "operationNo", pr.operation_id AS "operationId",
              pr.operation_name AS "operationName", pr.operation_no_next AS "nextOperationNo",
              pr.job_no AS "jobNo", pr.machine_id AS "machineId",
              COALESCE(NULLIF(pr.resource_group, ''), m.resource_group, '') AS "machineGroup",
              COALESCE(m.name, '') AS "machineName"
       FROM production_proses pr
       JOIN productions p ON p.id = pr.production_id
       LEFT JOIN machines m ON m.id = pr.machine_id
       ORDER BY p.production_no DESC, pr.operation_no`,
    )
    return result.rows
  }
}
