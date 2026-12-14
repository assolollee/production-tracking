export interface SessionUser {
  id: string
  username: string
  name: string
  role: string
  shiftId: string | null
  shiftName: string
}

export interface Shift {
  id: string
  name: string
}

export interface Production {
  id: string
  productionNo: string
  jobNo: string
  doNo: string
  motif: string
  color: string
  buyer: string
  construction: string
  orderQty: number
  route: Array<{ operationNo: string; operationId?: string | null; operationName?: string | null; nextOperationNo?: string | null; machineGroup: string; machineId: string | null; machineName: string; completed?: boolean }>
}

export interface ProductionLookup {
  id: string
  productionNo: string
}

export interface Machine {
  id: string
  group: string
  name: string
}

export interface Transaction {
  id: string
  productionId: string
  productionNo: string
  machineId: string
  machineGroup: string
  machineName: string
  operationNo: string
  startAt: string
  endAt: string
  quantity: number
  notes: string
  shiftName: string
  userId: string
  operatorUsername: string
  operatorName: string
  createdAt: string
}

export interface ProductionPayload {
  qrPayload: string
  productionNo: string
  jobNo: string
  buyer: string
  motif: string
  color: string
  orderQty: number
  construction: string
}
