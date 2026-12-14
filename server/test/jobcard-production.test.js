import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeJobcardProduction } from '../src/models/production-model.js'

test('maps jobcard rows into production header and route data', () => {
  const result = normalizeJobcardProduction([
    {
      productionNo: 'P-100',
      jobNo: 'JOB-100',
      orderQty: '2500.5',
      operationNo: 'OP-01',
      machineGroup: 'CALENDER',
      machineId: 'CAL-001',
      machineName: 'Calender 1',
    },
    {
      productionNo: 'P-100',
      jobNo: 'JOB-100',
      orderQty: '2500.5',
      operationNo: 'OP-02',
      machineGroup: 'BAGI GREIGE',
      machineId: 'BG-001',
      machineName: 'Bagi Greige 1',
    },
  ])

  assert.equal(result.productionNo, 'P-100')
  assert.equal(result.orderQty, 2500.5)
  assert.equal(result.route[0].machineGroup, 'CALENDER')
  assert.equal(result.route[0].machineId, 'CAL-001')
  assert.equal(result.route[1].sequence, 2)
})

test('uses safe defaults when JobId and WrkCtrId are blank', () => {
  const result = normalizeJobcardProduction([{
    productionNo: 'P-100',
    jobNo: '',
    orderQty: 100,
    operationNo: 'OP-01',
    machineGroup: 'CALENDER',
    machineId: '',
  }])

  assert.equal(result.jobNo, 'P-100')
  assert.equal(result.route[0].machineId, null)
  assert.equal(result.route[0].machineName, 'CALENDER')
})

test('rejects incomplete jobcard route data', () => {
  assert.throws(
    () => normalizeJobcardProduction([{
      productionNo: 'P-100',
      jobNo: 'JOB-100',
      orderQty: 100,
      operationNo: 'OP-01',
      machineGroup: '',
      machineId: 'CAL-001',
    }]),
    { message: 'Data jobcard tidak memiliki ResourceGroupID.' },
  )
})
