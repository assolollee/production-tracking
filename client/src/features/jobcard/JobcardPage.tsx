import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ClipboardList, Pencil, Plus, RefreshCw, Save, Search, Trash2, X } from 'lucide-react'
import { api } from '../../lib/api'

interface Jobcard {
  rowKey: string
  prodId: string | null
  fromDate: string | null
  fromDateStr: string | null
  toDate: string | null
  toDateStr: string | null
  fromTime: string | null
  fromTimeStr: string | null
  toTime: string | null
  toTimeStr: string | null
  jobId: string | null
  operationNo: string | null
  oprId: string | null
  oprName: string | null
  nextOperationNo: string | null
  workCenterId: string | null
  resourceGroupId: string | null
  quantity: number | null
  note: string | null
  isExecuted: boolean | null
}

interface JobcardDraft {
  rowKey: string
  expected: Jobcard | null
  prodId: string
  fromDate: string
  fromTime: string
  toDate: string
  toTime: string
  jobId: string
  operationNo: string
  oprId: string
  oprName: string
  nextOperationNo: string
  workCenterId: string
  resourceGroupId: string
  quantity: string
  note: string
}

function localDateTimeParts(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
  }
}

function blankDraft(): JobcardDraft {
  const start = new Date()
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const from = localDateTimeParts(start)
  const to = localDateTimeParts(end)
  return {
    rowKey: '',
    expected: null,
    prodId: '',
    fromDate: from.date,
    fromTime: from.time,
    toDate: to.date,
    toTime: to.time,
    jobId: '',
    operationNo: '',
    oprId: '',
    oprName: '',
    nextOperationNo: '',
    workCenterId: '',
    resourceGroupId: '',
    quantity: '',
    note: '',
  }
}

function display(value: string | number | null | undefined) {
  return value == null || value === '' ? '—' : String(value)
}

export default function JobcardPage() {
  const [jobcards, setJobcards] = useState<Jobcard[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [draft, setDraft] = useState<JobcardDraft | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'executed'>('all')

  const filteredJobcards = useMemo(() => {
    const query = search.trim().toLowerCase()
    return jobcards.filter((jobcard) => {
      const pending = jobcard.isExecuted !== true
      if (statusFilter === 'pending' && !pending) return false
      if (statusFilter === 'executed' && pending) return false
      if (!query) return true
      return [
        jobcard.prodId,
        jobcard.jobId,
        jobcard.operationNo,
        jobcard.oprName,
        jobcard.oprId,
        jobcard.workCenterId,
        jobcard.resourceGroupId,
        jobcard.note,
      ].some((value) => (value ?? '').toLowerCase().includes(query))
    })
  }, [jobcards, search, statusFilter])

  const loadJobcards = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const result = await api<{ jobcards: Jobcard[] }>('/jobcards')
      setJobcards(result.jobcards)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat data jobcard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadJobcards() }, [loadJobcards])

  function openCreate() {
    setError('')
    setSuccess('')
    setDraft(blankDraft())
  }

  function openEdit(jobcard: Jobcard) {
    setError('')
    setSuccess('')
    setDraft({
      rowKey: jobcard.rowKey,
      expected: jobcard,
      prodId: jobcard.prodId ?? '',
      fromDate: jobcard.fromDate ?? '',
      fromTime: jobcard.fromTime?.slice(0, 8) ?? '',
      toDate: jobcard.toDate ?? '',
      toTime: jobcard.toTime?.slice(0, 8) ?? '',
      jobId: jobcard.jobId ?? '',
      operationNo: jobcard.operationNo ?? '',
      oprId: jobcard.oprId ?? '',
      oprName: jobcard.oprName ?? '',
      nextOperationNo: jobcard.nextOperationNo ?? '',
      workCenterId: jobcard.workCenterId ?? '',
      resourceGroupId: jobcard.resourceGroupId ?? '',
      quantity: jobcard.quantity == null ? '' : String(jobcard.quantity),
      note: jobcard.note ?? '',
    })
  }

  async function saveJobcard(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const { rowKey, expected, ...data } = draft
      await api(rowKey ? `/jobcards/${encodeURIComponent(rowKey)}` : '/jobcards', {
        method: rowKey ? 'PUT' : 'POST',
        body: JSON.stringify({ ...data, ...(expected ? { expected } : {}) }),
      })
      setDraft(null)
      setSuccess(rowKey ? 'Jobcard berhasil diperbarui.' : 'Jobcard berhasil ditambahkan.')
      await loadJobcards()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Jobcard gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteJobcard(jobcard: Jobcard) {
    if (!window.confirm(`Hapus jobcard ${jobcard.prodId ?? ''} · ${jobcard.operationNo ?? ''}?`)) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      await api(`/jobcards/${encodeURIComponent(jobcard.rowKey)}`, {
        method: 'DELETE',
        body: JSON.stringify({ expected: jobcard }),
      })
      setSuccess('Jobcard pending berhasil dihapus.')
      await loadJobcards()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Jobcard gagal dihapus.')
    } finally {
      setBusy(false)
    }
  }

  const pendingCount = jobcards.filter((jobcard) => jobcard.isExecuted !== true).length
  const executedCount = jobcards.length - pendingCount

  return (
    <>
      <section className="page-heading account-page-heading">
        <div><span className="eyebrow blue-eyebrow">ADMINISTRASI · INTEGRASI AX</span><h1>Jobcard</h1><p>Kelola antrean data jobcard yang digunakan untuk mengirim proses ke AX.</p></div>
        <button className="primary-button account-add-button" onClick={openCreate} disabled={busy}><Plus size={16} /> Tambah Jobcard</button>
      </section>

      <div className="account-stats">
        <div className="account-stat-card"><span className="account-stat-icon"><ClipboardList size={18} /></span><span><small>Total jobcard</small><strong>{jobcards.length}</strong></span></div>
        <div className="account-stat-card"><span className="account-stat-icon active-stat"><RefreshCw size={18} /></span><span><small>Menunggu AX</small><strong>{pendingCount}</strong></span></div>
        <div className="account-stat-card"><span className="account-stat-icon role-stat"><Check size={18} /></span><span><small>Sudah dieksekusi</small><strong>{executedCount}</strong></span></div>
      </div>

      <section className="account-card">
        <header className="account-card-header">
          <div><h2>Data Jobcard</h2><p>Hanya jobcard pending yang dapat diedit atau dihapus.</p></div>
          <button className="refresh-button" onClick={() => void loadJobcards()} disabled={loading || busy}><RefreshCw size={15} /> Perbarui</button>
        </header>
        {error && !draft && <div className="notice error-notice"><X size={16} />{error}</div>}
        {success && <div className="notice success-notice"><Check size={16} />{success}</div>}
        <div className="transaction-filter-grid" style={{ marginBottom: '1rem' }}>
          <label className="search-field" style={{ margin: 0 }}>
            <Search size={17} />
            <input
              placeholder="Cari ProdId, JobId, Operation, Mesin, Operator..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="field">
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | 'pending' | 'executed')}>
              <option value="all">Semua Status AX</option>
              <option value="pending">Menunggu AX</option>
              <option value="executed">Sudah Dieksekusi</option>
            </select>
          </label>
        </div>
        {loading ? <div className="account-loading"><RefreshCw size={18} className="spin" /> Memuat jobcard...</div> : filteredJobcards.length ? (
          <div className="account-table-wrap">
            <table className="account-table jobcard-table">
              <thead><tr><th>Production / Job</th><th>Operation</th><th>Operator</th><th>Waktu Proses</th><th>Mesin</th><th>Qty</th><th>Catatan</th><th>Status AX</th><th>Aksi</th></tr></thead>
              <tbody>{filteredJobcards.map((jobcard) => {
                const pending = jobcard.isExecuted !== true
                return (
                  <tr key={jobcard.rowKey}>
                    <td><strong>{display(jobcard.prodId)}</strong><small className="jobcard-subline">{display(jobcard.jobId)}</small></td>
                    <td>{display(jobcard.operationNo)}<small className="jobcard-subline">Berikutnya: {display(jobcard.nextOperationNo)}</small></td>
                    <td>{display(jobcard.oprName)}<small className="jobcard-subline">{display(jobcard.oprId)}</small></td>
                    <td>{display(jobcard.fromDateStr)} {display(jobcard.fromTimeStr)}<small className="jobcard-subline">s/d {display(jobcard.toDateStr)} {display(jobcard.toTimeStr)}</small></td>
                    <td>{display(jobcard.workCenterId)}<small className="jobcard-subline">{display(jobcard.resourceGroupId)}</small></td>
                    <td>{display(jobcard.quantity)}</td>
                    <td className="jobcard-note-cell" title={jobcard.note ?? ''}>{display(jobcard.note)}</td>
                    <td><span className={`role-pill ${pending ? 'operator' : 'admin'}`}>{pending ? 'Menunggu AX' : 'Dieksekusi'}</span></td>
                    <td><div className="account-actions">
                      {pending && <>
                        <button className="account-action-button" onClick={() => openEdit(jobcard)} disabled={busy} title="Edit jobcard" aria-label={`Edit jobcard ${jobcard.prodId ?? ''}`}><Pencil size={15} /></button>
                        <button className="account-action-button jobcard-delete-button" onClick={() => void deleteJobcard(jobcard)} disabled={busy} title="Hapus jobcard pending" aria-label={`Hapus jobcard ${jobcard.prodId ?? ''}`}><Trash2 size={15} /></button>
                      </>}
                    </div></td>
                  </tr>
                )
              })}</tbody>
            </table>
          </div>
        ) : <div className="account-empty"><ClipboardList size={26} /><strong>{jobcards.length ? 'Jobcard tidak ditemukan' : 'Belum ada jobcard'}</strong><span>{jobcards.length ? 'Tidak ada data jobcard yang cocok dengan filter.' : 'Tambahkan jobcard atau simpan transaksi produksi untuk membuat antrean.'}</span></div>}
      </section>

      <div className="account-note"><Check size={16} /><span>Jobcard baru otomatis berstatus pending. Baris dengan IsExecuted=true hanya dapat dilihat agar data yang telah dikirim ke AX tidak terhapus.</span></div>

      {draft && (
        <div className="modal-backdrop" role="presentation" onClick={() => { if (!busy) setDraft(null) }}>
          <section className="account-modal jobcard-modal" role="dialog" aria-modal="true" aria-labelledby="jobcard-form-title" onClick={(event) => event.stopPropagation()}>
            <header className="account-modal-header"><div><span className="scanner-kicker">INTEGRASI AX · JOB CARD</span><h2 id="jobcard-form-title">{draft.rowKey ? 'Edit Jobcard' : 'Tambah Jobcard'}</h2></div><button className="icon-button" onClick={() => setDraft(null)} disabled={busy} aria-label="Tutup form"><X size={19} /></button></header>
            <form className="account-form" onSubmit={saveJobcard}>
              <div className="jobcard-form-grid">
                <label className="field"><span>ProdId <b>*</b></span><input value={draft.prodId} onChange={(event) => setDraft({ ...draft, prodId: event.target.value })} required maxLength={50} /></label>
                <label className="field"><span>JobId <b>*</b></span><input value={draft.jobId} onChange={(event) => setDraft({ ...draft, jobId: event.target.value })} required maxLength={50} /></label>
                <label className="field"><span>OprNum <b>*</b></span><input value={draft.operationNo} onChange={(event) => setDraft({ ...draft, operationNo: event.target.value })} required maxLength={50} /></label>
                <label className="field"><span>OprId</span><input value={draft.oprId} onChange={(event) => setDraft({ ...draft, oprId: event.target.value })} maxLength={30} /></label>
                <label className="field"><span>OprName</span><input value={draft.oprName} onChange={(event) => setDraft({ ...draft, oprName: event.target.value })} maxLength={50} /></label>
                <label className="field"><span>OprNumNext</span><input value={draft.nextOperationNo} onChange={(event) => setDraft({ ...draft, nextOperationNo: event.target.value })} maxLength={50} /></label>
                <label className="field"><span>FromDate <b>*</b></span><input type="date" value={draft.fromDate} onChange={(event) => setDraft({ ...draft, fromDate: event.target.value })} required /></label>
                <label className="field"><span>FromTime <b>*</b></span><input type="time" step="1" value={draft.fromTime} onChange={(event) => setDraft({ ...draft, fromTime: event.target.value })} required /></label>
                <label className="field"><span>ToDate <b>*</b></span><input type="date" value={draft.toDate} onChange={(event) => setDraft({ ...draft, toDate: event.target.value })} required /></label>
                <label className="field"><span>ToTime <b>*</b></span><input type="time" step="1" value={draft.toTime} onChange={(event) => setDraft({ ...draft, toTime: event.target.value })} required /></label>
                <label className="field"><span>WrkCtrId <b>*</b></span><input value={draft.workCenterId} onChange={(event) => setDraft({ ...draft, workCenterId: event.target.value })} required maxLength={50} /></label>
                <label className="field"><span>ResourceGroupID <b>*</b></span><input value={draft.resourceGroupId} onChange={(event) => setDraft({ ...draft, resourceGroupId: event.target.value })} required maxLength={50} /></label>
                <label className="field"><span>Quantity <b>*</b></span><input type="number" min="0.01" step="0.01" value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} required /></label>
                <label className="field"><span>Note <small>(maks. 100 karakter)</small></span><input value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} maxLength={100} /></label>
              </div>
              <div className="jobcard-execution-note">IsExecuted diatur otomatis menjadi false untuk antrean AX.</div>
              {error && <div className="notice error-notice"><X size={16} />{error}</div>}
              <footer className="account-modal-footer"><button type="button" className="secondary-button" onClick={() => { setDraft(null); setError('') }} disabled={busy}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : <><Save size={15} /> Simpan Jobcard</>}</button></footer>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
