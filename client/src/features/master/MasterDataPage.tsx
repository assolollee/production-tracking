import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Cpu, Factory, GitBranch, Pencil, Plus, RefreshCw, Save, Search, Trash2, X } from 'lucide-react'
import { api } from '../../lib/api'

type MasterTab = 'productions' | 'routes' | 'machines'

interface AdminProduction {
  id: string
  productionNo: string
  doNo: string
  motif: string
  color: string
  buyer: string
  construction: string
  orderQty: number
  active: boolean
  routeCount: number
}

interface AdminProductionRoute {
  id: string
  productionId: string
  productionNo: string
  operationNo: string
  operationId: string | null
  operationName: string | null
  nextOperationNo: string | null
  jobNo: string | null
  machineId: string | null
  machineGroup: string
  machineName: string
}

interface AdminMachine {
  id: string
  machineGroup: string
  name: string
  active: boolean
}

function display(value: string | number | null | undefined) {
  return value == null || value === '' ? '—' : String(value)
}

export default function MasterDataPage() {
  const [tab, setTab] = useState<MasterTab>('productions')
  const [productions, setProductions] = useState<AdminProduction[]>([])
  const [routes, setRoutes] = useState<AdminProductionRoute[]>([])
  const [machines, setMachines] = useState<AdminMachine[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [machineStatusFilter, setMachineStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [machineDraft, setMachineDraft] = useState<{ isEdit: boolean; id: string; resourceGroup: string; name: string; active: boolean } | null>(null)

  const loadData = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [prodRes, routeRes, machineRes] = await Promise.all([
        api<{ productions: AdminProduction[] }>('/admin/productions'),
        api<{ routes: AdminProductionRoute[] }>('/admin/production-routes'),
        api<{ machines: AdminMachine[] }>('/admin/machines'),
      ])
      setProductions(prodRes.productions)
      setRoutes(routeRes.routes)
      setMachines(machineRes.machines)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat data master.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadData() }, [loadData])

  const query = search.trim().toLowerCase()

  const filteredProductions = useMemo(() => {
    if (!query) return productions
    return productions.filter((item) =>
      [item.productionNo, item.doNo, item.motif, item.color, item.buyer, item.construction]
        .some((v) => (v ?? '').toLowerCase().includes(query)),
    )
  }, [productions, query])

  const filteredRoutes = useMemo(() => {
    if (!query) return routes
    return routes.filter((item) =>
      [item.productionNo, item.jobNo, item.operationNo, item.operationId, item.operationName, item.nextOperationNo, item.machineId, item.machineGroup, item.machineName]
        .some((v) => (v ?? '').toLowerCase().includes(query)),
    )
  }, [routes, query])

  const filteredMachines = useMemo(() => {
    return machines.filter((item) => {
      if (machineStatusFilter === 'active' && !item.active) return false
      if (machineStatusFilter === 'inactive' && item.active) return false
      if (!query) return true
      return [item.id, item.machineGroup, item.name].some((v) => (v ?? '').toLowerCase().includes(query))
    })
  }, [machines, query, machineStatusFilter])

  async function saveMachine(event: React.FormEvent) {
    event.preventDefault()
    if (!machineDraft) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const body = JSON.stringify({
        id: machineDraft.id.trim(),
        resourceGroup: machineDraft.resourceGroup.trim(),
        name: machineDraft.name.trim(),
        active: machineDraft.active,
      })
      if (machineDraft.isEdit) {
        await api(`/admin/machines/${encodeURIComponent(machineDraft.id)}`, { method: 'PUT', body })
        setSuccess(`Mesin ${machineDraft.id} berhasil diperbarui.`)
      } else {
        await api('/admin/machines', { method: 'POST', body })
        setSuccess(`Mesin ${machineDraft.id} berhasil ditambahkan.`)
      }
      setMachineDraft(null)
      await loadData()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan mesin.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteMachine(item: AdminMachine) {
    if (!window.confirm(`Hapus mesin ${item.id} (${item.name})?`)) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      await api(`/admin/machines/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
      setSuccess(`Mesin ${item.id} berhasil dihapus.`)
      await loadData()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menghapus mesin.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="page-heading account-page-heading">
        <div>
          <span className="eyebrow blue-eyebrow">ADMINISTRASI · DATA MASTER</span>
          <h1>Produksi, Proses &amp; Mesin</h1>
          <p>Lihat data Produksi, relasi Proses Produksi, dan daftar Mesin yang terdaftar.</p>
        </div>
        <button className="refresh-button" onClick={() => void loadData()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'spin' : ''} /> Perbarui
        </button>
      </section>

      <div className="account-stats">
        <div className="account-stat-card" onClick={() => setTab('productions')} style={{ cursor: 'pointer' }}>
          <span className="account-stat-icon"><Factory size={18} /></span>
          <span><small>Produksi</small><strong>{productions.length}</strong></span>
        </div>
        <div className="account-stat-card" onClick={() => setTab('routes')} style={{ cursor: 'pointer' }}>
          <span className="account-stat-icon active-stat"><GitBranch size={18} /></span>
          <span><small>Proses Produksi</small><strong>{routes.length}</strong></span>
        </div>
        <div className="account-stat-card" onClick={() => setTab('machines')} style={{ cursor: 'pointer' }}>
          <span className="account-stat-icon role-stat"><Cpu size={18} /></span>
          <span><small>Mesin</small><strong>{machines.length}</strong></span>
        </div>
      </div>

      <section className="account-card">
        <header className="account-card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className={tab === 'productions' ? 'primary-button' : 'secondary-button'} onClick={() => setTab('productions')}>
              <Factory size={15} /> Produksi ({filteredProductions.length})
            </button>
            <button type="button" className={tab === 'routes' ? 'primary-button' : 'secondary-button'} onClick={() => setTab('routes')}>
              <GitBranch size={15} /> Proses Produksi ({filteredRoutes.length})
            </button>
            <button type="button" className={tab === 'machines' ? 'primary-button' : 'secondary-button'} onClick={() => setTab('machines')}>
              <Cpu size={15} /> Mesin ({filteredMachines.length})
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {tab === 'machines' && (
              <>
                <select
                  value={machineStatusFilter}
                  onChange={(event) => setMachineStatusFilter(event.target.value as 'all' | 'active' | 'inactive')}
                  style={{ padding: '0.55rem 0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border)' }}
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => { setError(''); setSuccess(''); setMachineDraft({ isEdit: false, id: '', resourceGroup: '', name: '', active: true }) }}
                  disabled={busy}
                >
                  <Plus size={15} /> Tambah Mesin
                </button>
              </>
            )}
            <label className="search-field" style={{ margin: 0, minWidth: '260px' }}>
              <Search size={17} />
              <input placeholder="Cari data..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
          </div>
        </header>

        {error && !machineDraft && <div className="notice error-notice"><X size={16} />{error}</div>}
        {success && <div className="notice success-notice"><Check size={16} />{success}</div>}

        {loading ? (
          <div className="account-loading"><RefreshCw size={18} className="spin" /> Memuat data...</div>
        ) : tab === 'productions' ? (
          filteredProductions.length ? (
            <div className="account-table-wrap">
              <table className="account-table">
                <thead>
                  <tr><th>No. Produksi</th><th>DO No</th><th>Motif / Warna</th><th>Buyer</th><th>Order Qty</th><th>Proses</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {filteredProductions.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.productionNo}</strong></td>
                      <td>{display(item.doNo)}</td>
                      <td>{display(item.motif)}<small className="jobcard-subline">{display(item.color)}</small></td>
                      <td>{display(item.buyer)}</td>
                      <td>{item.orderQty}</td>
                      <td>{item.routeCount}</td>
                      <td><span className={`role-pill ${item.active ? 'admin' : 'operator'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="account-empty"><Factory size={26} /><strong>Data Production tidak ditemukan</strong></div>
        ) : tab === 'routes' ? (
          filteredRoutes.length ? (
            <div className="account-table-wrap">
              <table className="account-table">
                <thead>
                  <tr><th>No. Produksi</th><th>Job No</th><th>Op No</th><th>Op ID</th><th>Op Name</th><th>Next Op</th><th>Mesin ID</th></tr>
                </thead>
                <tbody>
                  {filteredRoutes.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.productionNo}</strong></td>
                      <td>{display(item.jobNo)}</td>
                      <td>{item.operationNo}</td>
                      <td>{display(item.operationId)}</td>
                      <td>{display(item.operationName)}</td>
                      <td>{display(item.nextOperationNo)}</td>
                      <td>{display(item.machineId)}<small className="jobcard-subline">{display(item.machineName || item.machineGroup)}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="account-empty"><GitBranch size={26} /><strong>Data Production Route tidak ditemukan</strong></div>
        ) : filteredMachines.length ? (
          <div className="account-table-wrap">
            <table className="account-table">
              <thead>
                <tr><th>Mesin ID</th><th>Resource Group</th><th>Nama Mesin</th><th>Status</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {filteredMachines.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.id}</strong></td>
                    <td>{item.machineGroup}</td>
                    <td>{item.name}</td>
                    <td><span className={`role-pill ${item.active ? 'admin' : 'operator'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td>
                      <div className="account-actions">
                        <button
                          type="button"
                          className="account-action-button"
                          onClick={() => { setError(''); setSuccess(''); setMachineDraft({ isEdit: true, id: item.id, resourceGroup: item.machineGroup, name: item.name, active: item.active }) }}
                          disabled={busy}
                          title="Edit mesin"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="account-action-button jobcard-delete-button"
                          onClick={() => void deleteMachine(item)}
                          disabled={busy}
                          title="Hapus mesin"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="account-empty"><Cpu size={26} /><strong>Data Mesin tidak ditemukan</strong></div>}
      </section>

      {machineDraft && (
        <div className="modal-backdrop" role="presentation" onClick={() => { if (!busy) setMachineDraft(null) }}>
          <section className="account-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <header className="account-modal-header">
              <div>
                <span className="scanner-kicker">ADMINISTRASI · MESIN</span>
                <h2>{machineDraft.isEdit ? 'Edit Mesin' : 'Tambah Mesin'}</h2>
              </div>
              <button className="icon-button" onClick={() => setMachineDraft(null)} disabled={busy} aria-label="Tutup form"><X size={19} /></button>
            </header>
            <form className="account-form" onSubmit={saveMachine}>
              <label className="field">
                <span>ID Mesin <b>*</b></span>
                <input
                  value={machineDraft.id}
                  onChange={(event) => setMachineDraft({ ...machineDraft, id: event.target.value })}
                  required
                  disabled={machineDraft.isEdit || busy}
                  maxLength={60}
                />
              </label>
              <label className="field">
                <span>Resource Group <b>*</b></span>
                <input
                  value={machineDraft.resourceGroup}
                  onChange={(event) => setMachineDraft({ ...machineDraft, resourceGroup: event.target.value })}
                  required
                  disabled={busy}
                  maxLength={60}
                />
              </label>
              <label className="field">
                <span>Nama Mesin <b>*</b></span>
                <input
                  value={machineDraft.name}
                  onChange={(event) => setMachineDraft({ ...machineDraft, name: event.target.value })}
                  required
                  disabled={busy}
                  maxLength={120}
                />
              </label>
              <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={machineDraft.active}
                  onChange={(event) => setMachineDraft({ ...machineDraft, active: event.target.checked })}
                  disabled={busy}
                  style={{ width: 'auto' }}
                />
                <span>Mesin Aktif</span>
              </label>
              {error && <div className="notice error-notice"><X size={16} />{error}</div>}
              <footer className="account-modal-footer">
                <button type="button" className="secondary-button" onClick={() => { setMachineDraft(null); setError('') }} disabled={busy}>Batal</button>
                <button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : <><Save size={15} /> Simpan Mesin</>}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
