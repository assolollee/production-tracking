import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeAxProduction } from '../src/services/ax-production-client.js'

test('normalizes AX production header and route field labels', () => {
  const result = normalizeAxProduction({
    'Production ID': 'OP.012026.000002',
    'No. DO / Job': 'RTR.2025.DEC.122',
    Motif: 'NM 0691',
    Warna: 'Bw',
    Buyer: 'LL',
    Konstruksi: '30 RY x 30 RY',
    'Order Qty': '2,500.00',
    'Production Route': [
      { 'Operation Number': 'OP-01', 'Resource groupID': 'CALENDER', 'Mesin ID': 'CAL-001' },
    ],
  })

  assert.equal(result.productionNo, 'OP.012026.000002')
  assert.equal(result.jobNo, 'RTR.2025.DEC.122')
  assert.equal(result.doNo, 'RTR.2025.DEC.122')
  assert.equal(result.orderQty, 2500)
  assert.deepEqual(result.route[0], {
    operationNo: 'OP-01',
    machineGroup: 'CALENDER',
    machineId: 'CAL-001',
    machineName: 'CAL-001',
    sequence: 1,
  })
})

test('normalizes a camelCase response wrapped in data', () => {
  const result = normalizeAxProduction({
    data: {
      productionId: 'P.012026.000002',
      jobNo: 'JOB-01',
      doNo: 'DO-01',
      motif: 'M1',
      color: 'Blue',
      buyer: 'Buyer',
      construction: 'Construction',
      orderQty: 100,
      routes: [{ operationNumber: 'OP-01', resourceGroupId: 'CALENDER', machineId: 'CAL-001' }],
    },
  })

  assert.equal(result.jobNo, 'JOB-01')
  assert.equal(result.doNo, 'DO-01')
  assert.equal(result.route[0].machineGroup, 'CALENDER')
})

test('rejects responses without usable production routes', () => {
  assert.throws(
    () => normalizeAxProduction({ productionId: 'P-1', routes: [] }),
    { message: 'Response AX tidak memiliki production route.' },
  )
})
