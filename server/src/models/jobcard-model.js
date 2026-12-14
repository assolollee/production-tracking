import { pool } from '../config/database.js'

const rowColumns = `
  ctid::text AS "rowKey",
  "ProdId" AS "prodId",
  to_char("FromDate", 'YYYY-MM-DD') AS "fromDate",
  "FromDateStr" AS "fromDateStr",
  to_char("ToDate", 'YYYY-MM-DD') AS "toDate",
  "ToDateStr" AS "toDateStr",
  "FromTime" AS "fromTime",
  "FromTimeStr" AS "fromTimeStr",
  "ToTime" AS "toTime",
  "ToTimeStr" AS "toTimeStr",
  "JobId" AS "jobId",
  "OprNum" AS "operationNo",
  "OprId" AS "oprId",
  "OprName" AS "oprName",
  "OprNumNext" AS "nextOperationNo",
  "WrkCtrId" AS "workCenterId",
  "ResourceGroupID" AS "resourceGroupId",
  "Quantity" AS "quantity",
  "Note" AS "note",
  "IsExecuted" AS "isExecuted"`

const snapshotFields = [
  'prodId', 'fromDate', 'fromDateStr', 'toDate', 'toDateStr',
  'fromTime', 'fromTimeStr', 'toTime', 'toTimeStr', 'jobId',
  'operationNo', 'oprId', 'oprName', 'nextOperationNo', 'workCenterId', 'resourceGroupId',
  'quantity', 'note', 'isExecuted',
]

function matchesSnapshot(row, expected) {
  return expected && snapshotFields.every((field) => row[field] === expected[field])
}

export class JobcardModel {
  async list() {
    const result = await pool.query(
      `SELECT ${rowColumns}
       FROM public.jobcard
       ORDER BY "FromDate" DESC NULLS LAST, "FromTime" DESC NULLS LAST, ctid`,
    )
    return result.rows
  }

  async create(data) {
    const result = await pool.query(
      `INSERT INTO public.jobcard (
         "ProdId", "FromDate", "FromDateStr", "ToDate", "ToDateStr",
         "FromTime", "FromTimeStr", "ToTime", "ToTimeStr", "JobId",
         "OprNum", "OprId", "OprName", "OprNumNext", "WrkCtrId", "ResourceGroupID",
         "Quantity", "Note", "IsExecuted"
       ) VALUES (
         $1, $2::date, to_char($2::date, 'DD-MM-YYYY'),
         $3::date, to_char($3::date, 'DD-MM-YYYY'),
         $4::time, to_char($4::time, 'HH24:MI:SS'),
         $5::time, to_char($5::time, 'HH24:MI:SS'),
         $6, $7, $8, $9, $10, $11, $12, $13::real, $14, FALSE
       )
       RETURNING ${rowColumns}`,
      [
        data.prodId, data.fromDate, data.toDate, data.fromTime, data.toTime,
        data.jobId, data.operationNo, data.oprId, data.oprName,
        data.nextOperationNo, data.workCenterId, data.resourceGroupId,
        data.quantity, data.note,
      ],
    )
    return result.rows[0]
  }

  async update(rowKey, expected, data) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const current = await client.query(
        `SELECT ${rowColumns}
         FROM public.jobcard
         WHERE ctid = $1::tid
         FOR UPDATE`,
        [rowKey],
      )
      const row = current.rows[0]
      if (!row || row.isExecuted === true || !matchesSnapshot(row, expected)) {
        await client.query('ROLLBACK')
        return null
      }

      const updated = await client.query(
        `UPDATE public.jobcard
         SET "ProdId" = $2,
             "FromDate" = $3::date,
             "FromDateStr" = to_char($3::date, 'DD-MM-YYYY'),
             "ToDate" = $4::date,
             "ToDateStr" = to_char($4::date, 'DD-MM-YYYY'),
             "FromTime" = $5::time,
             "FromTimeStr" = to_char($5::time, 'HH24:MI:SS'),
             "ToTime" = $6::time,
             "ToTimeStr" = to_char($6::time, 'HH24:MI:SS'),
             "JobId" = $7,
             "OprNum" = $8,
             "OprId" = $9,
             "OprName" = $10,
             "OprNumNext" = $11,
             "WrkCtrId" = $12,
             "ResourceGroupID" = $13,
             "Quantity" = $14::real,
             "Note" = $15,
             "IsExecuted" = FALSE
         WHERE ctid = $1::tid
         RETURNING ${rowColumns}`,
        [
          rowKey, data.prodId, data.fromDate, data.toDate, data.fromTime,
          data.toTime, data.jobId, data.operationNo, data.oprId, data.oprName,
          data.nextOperationNo, data.workCenterId, data.resourceGroupId,
          data.quantity, data.note,
        ],
      )
      await client.query('COMMIT')
      return updated.rows[0] ?? null
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async delete(rowKey, expected) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const current = await client.query(
        `SELECT ${rowColumns}
         FROM public.jobcard
         WHERE ctid = $1::tid
         FOR UPDATE`,
        [rowKey],
      )
      const row = current.rows[0]
      if (!row || row.isExecuted === true || !matchesSnapshot(row, expected)) {
        await client.query('ROLLBACK')
        return false
      }

      await client.query('DELETE FROM public.jobcard WHERE ctid = $1::tid', [rowKey])
      await client.query('COMMIT')
      return true
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}
