import { pool } from '../config/database.js'

export class AxSqlServerConfigModel {
  async get() {
    const result = await pool.query(
      `SELECT server, port, database_name AS "databaseName", username,
        password_ciphertext AS "passwordCiphertext", password_iv AS "passwordIv",
        password_auth_tag AS "passwordAuthTag", query_text AS "queryText",
        enabled, encrypt, trust_server_certificate AS "trustServerCertificate",
        updated_at AS "updatedAt"
       FROM ax_sqlserver_config
       WHERE id = 1`,
    )
    return result.rows[0] ?? null
  }

  async save(config) {
    const result = await pool.query(
      `INSERT INTO ax_sqlserver_config (
         id, server, port, database_name, username,
         password_ciphertext, password_iv, password_auth_tag,
         query_text, enabled, encrypt, trust_server_certificate, updated_at
       ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
       ON CONFLICT (id) DO UPDATE SET
         server=EXCLUDED.server,
         port=EXCLUDED.port,
         database_name=EXCLUDED.database_name,
         username=EXCLUDED.username,
         password_ciphertext=EXCLUDED.password_ciphertext,
         password_iv=EXCLUDED.password_iv,
         password_auth_tag=EXCLUDED.password_auth_tag,
         query_text=EXCLUDED.query_text,
         enabled=EXCLUDED.enabled,
         encrypt=EXCLUDED.encrypt,
         trust_server_certificate=EXCLUDED.trust_server_certificate,
         updated_at=NOW()
       RETURNING server, port, database_name AS "databaseName", username,
         password_ciphertext AS "passwordCiphertext", password_iv AS "passwordIv",
         password_auth_tag AS "passwordAuthTag", query_text AS "queryText",
         enabled, encrypt, trust_server_certificate AS "trustServerCertificate",
         updated_at AS "updatedAt"`,
      [
        config.server, config.port, config.databaseName, config.username,
        config.passwordCiphertext, config.passwordIv, config.passwordAuthTag,
        config.queryText, config.enabled, config.encrypt, config.trustServerCertificate,
      ],
    )
    return result.rows[0]
  }
}
