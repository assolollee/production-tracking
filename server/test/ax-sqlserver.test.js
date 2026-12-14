import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeSqlServerRows } from '../src/services/ax-sqlserver-client.js'
import { validateQuery } from '../src/services/ax-sqlserver-config-service.js'

test('accepts a single parameterized SELECT query', () => {
  assert.equal(
    validateQuery('SELECT productionId FROM dbo.Production WHERE productionId = @productionId'),
    'SELECT productionId FROM dbo.Production WHERE productionId = @productionId',
  )
})

test('rejects query text that is not a single read-only parameterized statement', () => {
  assert.throws(() => validateQuery('UPDATE dbo.Production SET color = @productionId'), /SELECT atau CTE/)
  assert.throws(() => validateQuery('SELECT productionId FROM dbo.Production'), /wajib menggunakan parameter/)
  assert.throws(() => validateQuery('SELECT 1 AS value WHERE id = @productionId; SELECT 2'), /titik koma/)
  assert.throws(() => validateQuery('SELECT 1 AS value WHERE id = @productionId; DROP TABLE users'), /titik koma/)
})

test('normalizes SQL Server rows into one production header and its route', () => {
  const result = normalizeSqlServerRows([
    {
      productionId: 'P-100',
      jobNo: 'JOB-100',
      doNo: 'DO-100',
      motif: 'M1',
      color: 'Blue',
      buyer: 'Buyer',
      construction: '30x30',
      orderQty: 500,
      operationNo: '10',
      machineGroup: 'CALENDER',
      machineId: 'CAL-001',
      machineName: 'Calender 1',
    },
    {
      productionId: 'P-100',
      jobNo: 'JOB-100',
      doNo: 'DO-100',
      motif: 'M1',
      color: 'Blue',
      buyer: 'Buyer',
      construction: '30x30',
      orderQty: 500,
      operationNo: '20',
      machineGroup: 'SINGEING',
      machineId: 'SG-001',
    },
  ])

  assert.equal(result.productionNo, 'P-100')
  assert.equal(result.jobNo, 'JOB-100')
  assert.equal(result.doNo, 'DO-100')
  assert.equal(result.route.length, 2)
  assert.equal(result.route[1].machineGroup, 'SINGEING')
  assert.equal(result.route[1].machineName, 'SG-001')
})

test('rejects an empty SQL Server result set', () => {
  assert.throws(() => normalizeSqlServerRows([]), { message: 'Query SQL Server tidak menemukan data untuk Production ID tersebut.' })
})
