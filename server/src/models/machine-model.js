import { pool } from '../config/database.js'

export class MachineModel {
  async findByQr(qrPayload) {
    const [group, ...machineIdParts] = qrPayload.split(';')
    const machineId = machineIdParts.join(';').trim()
    if (!group?.trim() || !machineId) return null
    const result = await pool.query(
      'SELECT id, resource_group AS "group", name FROM machines WHERE active = TRUE AND id = $1 AND LOWER(resource_group) = LOWER($2)',
      [machineId, group.trim()],
    )
    return result.rows[0] ?? null
  }

  async findById(id) {
    const result = await pool.query(
      'SELECT id, resource_group AS "group", name FROM machines WHERE active = TRUE AND id = $1',
      [id],
    )
    return result.rows[0] ?? null
  }

  async listAll() {
    const result = await pool.query(
      'SELECT id, resource_group AS "machineGroup", name, active FROM machines ORDER BY resource_group, id',
    )
    return result.rows
  }

  async create({ id, resourceGroup, name, active }) {
    const result = await pool.query(
      `INSERT INTO machines (id, resource_group, name, active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, resource_group AS "machineGroup", name, active`,
      [id, resourceGroup, name, active],
    )
    return result.rows[0]
  }

  async update(id, { resourceGroup, name, active }) {
    const result = await pool.query(
      `UPDATE machines
       SET resource_group = $2, name = $3, active = $4
       WHERE id = $1
       RETURNING id, resource_group AS "machineGroup", name, active`,
      [id, resourceGroup, name, active],
    )
    return result.rows[0] ?? null
  }

  async remove(id) {
    const result = await pool.query('DELETE FROM machines WHERE id = $1 RETURNING id', [id])
    return result.rowCount > 0
  }
}
