import { pool } from '../config/database.js'

const transactionSelect = `
  SELECT t.id, t.production_id AS "productionId", p.production_no AS "productionNo",
    t.machine_id AS "machineId", m.resource_group AS "machineGroup", m.name AS "machineName",
    t.operation_id AS "operationId", t.operation_no AS "operationNo", t.start_at AS "startAt", t.end_at AS "endAt",
    t.quantity::float AS quantity, t.notes, COALESCE(s.name, 'Tanpa shift') AS "shiftName",
    t.user_id AS "userId", u.username AS "operatorUsername", u.full_name AS "operatorName",
    t.created_at AS "createdAt"
  FROM transactions t
  JOIN productions p ON p.id = t.production_id
  JOIN machines m ON m.id = t.machine_id
  LEFT JOIN shifts s ON s.id = t.shift_id
  JOIN users u ON u.id = t.user_id`

const jobcardColumns = `(
  "ProdId", "FromDate", "FromDateStr", "ToDate", "ToDateStr",
  "FromTime", "FromTimeStr", "ToTime", "ToTimeStr", "JobId",
  "OprNum", "OprNumNext", "WrkCtrId", "ResourceGroupID",
  "Quantity", "Note", "IsExecuted"
)`

const jobcardValues = `
  SELECT p.production_no,
    (t.start_at AT TIME ZONE 'Asia/Jakarta')::date,
    to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY'),
    (t.end_at AT TIME ZONE 'Asia/Jakarta')::date,
    to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY'),
    (t.start_at AT TIME ZONE 'Asia/Jakarta')::time,
    to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
    (t.end_at AT TIME ZONE 'Asia/Jakarta')::time,
    to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
    COALESCE(current_route.job_no, p.production_no), t.operation_no, current_route.operation_no_next,
    m.id, m.resource_group, t.quantity::real, t.notes, FALSE
  FROM transactions t
  JOIN productions p ON p.id = t.production_id
  JOIN machines m ON m.id = t.machine_id
  LEFT JOIN production_proses current_route
    ON current_route.production_id = t.production_id
   AND current_route.operation_no = t.operation_no
  WHERE t.id = $1`

export class TransactionModel {
  async upsertJobcardForTransaction(transactionId, client) {
    const pending = await client.query(
      `SELECT jc.ctid::text AS row_id
       FROM public.jobcard jc
       JOIN transactions t ON t.id = $1
       JOIN productions p ON p.id = t.production_id
       WHERE jc."ProdId" = p.production_no
         AND jc."OprNum" = t.operation_no
         AND (t.operation_id IS NULL OR jc."OprId" = t.operation_id)
         AND jc."IsExecuted" IS NOT TRUE
       ORDER BY jc.ctid
       LIMIT 1
       FOR UPDATE OF jc`,
      [transactionId],
    )
    if (!pending.rows[0]) {
      await this.insertJobcard(transactionId, client)
      return
    }

    await client.query(
      `UPDATE public.jobcard jc
       SET "FromDate" = (t.start_at AT TIME ZONE 'Asia/Jakarta')::date,
           "FromDateStr" = to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD'),
           "ToDate" = (t.end_at AT TIME ZONE 'Asia/Jakarta')::date,
           "ToDateStr" = to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD'),
           "FromTime" = (t.start_at AT TIME ZONE 'Asia/Jakarta')::time,
           "FromTimeStr" = to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
           "ToTime" = (t.end_at AT TIME ZONE 'Asia/Jakarta')::time,
           "ToTimeStr" = to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
           "Quantity" = t.quantity::real,
           "Note" = t.notes,
           "WrkCtrId" = t.machine_id
       FROM transactions t
       WHERE t.id = $1
         AND jc.ctid = $2::tid`,
      [transactionId, pending.rows[0].row_id],
    )
  }

  async insertJobcard(transactionId, client) {
    await client.query(
      `INSERT INTO public.jobcard ${jobcardColumns} ${jobcardValues}`,
      [transactionId],
    )
  }

  async syncPendingJobcard(before, transactionId, client) {
    const pending = await client.query(
      `SELECT jc.ctid::text AS row_id
       FROM public.jobcard jc
       JOIN productions p ON p.id = $1
       WHERE jc."ProdId" = p.production_no
         AND jc."OprNum" = $2
         AND jc."FromDate" = ($3::timestamptz AT TIME ZONE 'Asia/Jakarta')::date
         AND jc."FromDateStr" = to_char($3::timestamptz AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY')
         AND jc."FromTime" = ($3::timestamptz AT TIME ZONE 'Asia/Jakarta')::time
         AND jc."FromTimeStr" = to_char($3::timestamptz AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS')
         AND jc."IsExecuted" IS NOT TRUE
       ORDER BY jc.ctid
       LIMIT 1
       FOR UPDATE OF jc`,
      [before.productionId, before.operationNo, before.startAt],
    )
    if (!pending.rows[0]) {
      await this.insertJobcard(transactionId, client)
      return
    }

    await client.query(
      `UPDATE public.jobcard jc
       SET "FromDate" = (t.start_at AT TIME ZONE 'Asia/Jakarta')::date,
           "FromDateStr" = to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD'),
           "ToDate" = (t.end_at AT TIME ZONE 'Asia/Jakarta')::date,
           "ToDateStr" = to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD'),
           "FromTime" = (t.start_at AT TIME ZONE 'Asia/Jakarta')::time,
           "FromTimeStr" = to_char(t.start_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
           "ToTime" = (t.end_at AT TIME ZONE 'Asia/Jakarta')::time,
           "ToTimeStr" = to_char(t.end_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
           "Quantity" = t.quantity::real
       FROM transactions t
       WHERE t.id = $1
         AND jc.ctid = $2::tid`,
      [transactionId, pending.rows[0].row_id],
    )
  }

  async list(filters) {
    const query = filters
      ? pool.query(
        `${transactionSelect}
         WHERE t.deleted_at IS NULL
           AND (p.production_no = $1 OR p.id::text = $1)
           AND t.operation_no = $2
         ORDER BY t.created_at DESC`,
        [filters.productionId, filters.operationId],
      )
      : pool.query(`${transactionSelect} WHERE t.deleted_at IS NULL ORDER BY t.created_at DESC LIMIT 100`)
    const result = await query
    return result.rows
  }

  async findById(id, client = pool) {
    const result = await client.query(`${transactionSelect} WHERE t.id = $1 AND t.deleted_at IS NULL`, [id])
    return result.rows[0] ?? null
  }

  async create(data, actor) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const inserted = await client.query(
        `INSERT INTO transactions
          (production_id, machine_id, operation_id, operation_no, shift_id, user_id, start_at, end_at, quantity, notes, qr_payload, idempotency_key)
         VALUES (
          $1,
          $2,
          COALESCE($12, (SELECT operation_id FROM production_proses WHERE production_id = $1 AND operation_no = $3 LIMIT 1)),
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          $10,
          $11
         )
         ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
        [data.productionId, data.machineId, data.operationNo, actor.shiftId, actor.sub, data.startAt, data.endAt, data.quantity, data.notes, data.qrPayload, data.idempotencyKey, data.operationId ?? null],
      )
      if (!inserted.rows[0]) {
        const duplicate = await client.query('SELECT id FROM transactions WHERE idempotency_key = $1', [data.idempotencyKey])
        const transaction = await this.findById(duplicate.rows[0].id, client)
        await client.query('COMMIT')
        return transaction
      }
      const transaction = await this.findById(inserted.rows[0].id, client)
      await client.query(
        'INSERT INTO audit_logs (transaction_id, user_id, action, after_data) VALUES ($1,$2,$3,$4)',
        [transaction.id, actor.sub, 'create', JSON.stringify(transaction)],
      )
      await this.upsertJobcardForTransaction(transaction.id, client)
      await client.query('COMMIT')
      return transaction
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async update(id, data, actor) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const before = await this.findById(id, client)
      if (!before) {
        await client.query('ROLLBACK')
        return null
      }
      await client.query(
        `UPDATE transactions SET production_id=$1, machine_id=$2,
          operation_id=COALESCE($10, (SELECT operation_id FROM production_proses WHERE production_id = $1 AND operation_no = $3 LIMIT 1)),
          operation_no=$3, start_at=$4,
          end_at=$5, quantity=$6, notes=$7, qr_payload=$8, updated_at=NOW() WHERE id=$9`,
        [data.productionId, data.machineId, data.operationNo, data.startAt, data.endAt, data.quantity, data.notes, data.qrPayload, id, data.operationId ?? null],
      )
      const after = await this.findById(id, client)
      await client.query(
        'INSERT INTO audit_logs (transaction_id, user_id, action, before_data, after_data) VALUES ($1,$2,$3,$4,$5)',
        [id, actor.sub, 'update', JSON.stringify(before), JSON.stringify(after)],
      )
      await this.syncPendingJobcard(before, id, client)
      await client.query('COMMIT')
      return after
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async softDelete(id, actor) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const before = await this.findById(id, client)
      if (!before) {
        await client.query('ROLLBACK')
        return null
      }
      await client.query('UPDATE transactions SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1', [id])
      await client.query(
        'INSERT INTO audit_logs (transaction_id, user_id, action, before_data) VALUES ($1,$2,$3,$4)',
        [id, actor.sub, 'delete', JSON.stringify(before)],
      )
      await client.query('COMMIT')
      return { deleted: true }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}
