import { useCallback, useEffect, useState } from 'react'
import { Check, Database, RefreshCw, Save, ShieldCheck, X } from 'lucide-react'
import { api } from '../../lib/api'

interface AxSqlServerConfig {
  server: string
  port: number
  databaseName: string
  username: string
  queryText: string
  enabled: boolean
  encrypt: boolean
  trustServerCertificate: boolean
  passwordConfigured: boolean
  encryptionKeyConfigured: boolean
  updatedAt: string | null
}

interface AxSqlServerDraft {
  server: string
  port: string
  databaseName: string
  username: string
  password: string
  queryText: string
  enabled: boolean
  encrypt: boolean
  trustServerCertificate: boolean
}

const blankDraft: AxSqlServerDraft = {
  server: '36.93.97.66',
  port: '1433',
  databaseName: 'MicrosoftDynamicsAX',
  username: 'scadev0\\washen',
  password: 'p@$$w0rd',
  queryText: '',
  enabled: false,
  encrypt: false,
  trustServerCertificate: true,
}

export default function AxSqlServerSettingsPage() {
  const [config, setConfig] = useState<AxSqlServerConfig | null>(null)
  const [draft, setDraft] = useState<AxSqlServerDraft>(blankDraft)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadConfig = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const result = await api<{ config: AxSqlServerConfig }>('/settings/ax-sqlserver')
      setConfig(result.config)
      setDraft({
        server: result.config.server,
        port: String(result.config.port),
        databaseName: result.config.databaseName,
        username: result.config.username,
        password: '',
        queryText: result.config.queryText,
        enabled: result.config.enabled,
        encrypt: result.config.encrypt,
        trustServerCertificate: result.config.trustServerCertificate,
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat konfigurasi SQL Server.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadConfig() }, [loadConfig])

  async function saveConfig(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const result = await api<{ config: AxSqlServerConfig }>('/settings/ax-sqlserver', {
        method: 'PUT',
        body: JSON.stringify({ ...draft, port: Number(draft.port) }),
      })
      setConfig(result.config)
      setDraft((current) => ({ ...current, password: '' }))
      setSuccess('Konfigurasi SQL Server berhasil disimpan.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Konfigurasi SQL Server gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  async function testConnection() {
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const result = await api<{ message: string }>('/settings/ax-sqlserver/test-connection', { method: 'POST' })
      setSuccess(result.message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Koneksi SQL Server gagal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="page-heading account-page-heading">
        <div><span className="eyebrow blue-eyebrow">ADMINISTRASI · INTEGRASI AX</span><h1>Konfigurasi SQL Server</h1><p>Atur sumber data dan query untuk tombol Get Data dari AX.</p></div>
        <button className="refresh-button" onClick={() => void loadConfig()} disabled={loading || busy}><RefreshCw size={15} /> Muat ulang</button>
      </section>

      <section className="account-card ax-sql-card">
        <header className="account-card-header">
          <div><h2><Database size={16} /> Koneksi dan query produksi</h2><p>Password disimpan terenkripsi di database aplikasi dan tidak pernah ditampilkan kembali.</p></div>
          <span className={`role-pill ${config?.enabled ? 'operator' : 'admin'}`}>{config?.enabled ? 'SQL Server aktif' : 'SQL Server nonaktif'}</span>
        </header>
        {error && <div className="notice error-notice"><X size={16} />{error}</div>}
        {success && <div className="notice success-notice"><Check size={16} />{success}</div>}

        {loading ? <div className="account-loading"><RefreshCw size={18} className="spin" /> Memuat konfigurasi...</div> : (
          <form className="account-form ax-sql-form" onSubmit={saveConfig}>
            {!config?.encryptionKeyConfigured && <div className="notice error-notice"><ShieldCheck size={16} /><span>Atur <code>AX_SQLSERVER_ENCRYPTION_KEY</code> (kunci acak 32-byte Base64) di <code>server/.env</code>, lalu restart API sebelum menyimpan password.</span></div>}
            <div className="ax-sql-form-grid">
              <label className="field"><span>SQL Server <b>*</b></span><input value={draft.server} onChange={(event) => setDraft({ ...draft, server: event.target.value })} required maxLength={255} placeholder="contoh: sqlserver.internal" /></label>
              <label className="field"><span>Port <b>*</b></span><input type="number" min="1" max="65535" value={draft.port} onChange={(event) => setDraft({ ...draft, port: event.target.value })} required /></label>
              <label className="field"><span>Database <b>*</b></span><input value={draft.databaseName} onChange={(event) => setDraft({ ...draft, databaseName: event.target.value })} required maxLength={128} /></label>
              <label className="field"><span>Username SQL Server <b>*</b></span><input value={draft.username} onChange={(event) => setDraft({ ...draft, username: event.target.value })} required maxLength={128} autoComplete="username" /></label>
              <label className="field ax-sql-password"><span>Password SQL Server {config?.passwordConfigured ? '' : <b>*</b>}</span><input type="password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} required={!config?.passwordConfigured && draft.enabled} autoComplete="new-password" placeholder={config?.passwordConfigured ? 'Kosongkan untuk mempertahankan password tersimpan' : 'Masukkan password SQL Server'} /></label>
            </div>

            <div className="ax-sql-checkboxes">
              <label className="account-checkbox"><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })} /><span>Gunakan SQL Server saat Get Data dari AX</span></label>
              <label className="account-checkbox"><input type="checkbox" checked={draft.encrypt} onChange={(event) => setDraft({ ...draft, encrypt: event.target.checked })} /><span>Enkripsi koneksi TLS</span></label>
              <label className="account-checkbox"><input type="checkbox" checked={draft.trustServerCertificate} onChange={(event) => setDraft({ ...draft, trustServerCertificate: event.target.checked })} /><span>Percayai sertifikat server (untuk sertifikat internal/self-signed)</span></label>
            </div>

            <label className="field ax-sql-query"><span>Query route produksi <b>*</b></span><textarea value={draft.queryText} onChange={(event) => setDraft({ ...draft, queryText: event.target.value })} required maxLength={20000} rows={13} spellCheck={false} placeholder="SELECT kolom_header, kolom_route FROM ... WHERE ProductionId = @productionId" /></label>

            <div className="account-note ax-sql-query-help"><ShieldCheck size={16} /><span>
              Query hanya boleh membaca data (`SELECT`/`WITH`), tanpa titik koma, dan wajib memakai parameter `@productionId`—jangan gabungkan ID QR ke teks query. Kembalikan satu baris per operasi dengan header berulang. Header perlu `productionId`, `jobNo` atau `noDoJob`, `doNo`, `motif`, `color`, `buyer`, `construction`, `orderQty`; route perlu `operationNo`, `machineGroup` atau `resourceGroupId`, `machineId`, dan opsional `machineName`. Gunakan login SQL read-only.
            </span></div>

            <footer className="ax-sql-footer">
              <button type="button" className="secondary-button" onClick={() => void testConnection()} disabled={busy || !config?.passwordConfigured}><Database size={15} /> Uji koneksi</button>
              <button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : <><Save size={15} /> Simpan konfigurasi</>}</button>
            </footer>
          </form>
        )}
      </section>
    </>
  )
}
