import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownUp, ArrowRight, Check, ChevronDown, ClipboardList, Clock3, Database,
  Factory, FilePlus2, History, LockKeyhole, LogOut, Menu, Pencil, Plus, QrCode, RefreshCw,
  Save, Search, Settings2, Smartphone, Trash2, UserRound, X,
} from 'lucide-react'
import { api, toIso, toLocalDateTime } from '../../lib/api'
import type { Machine, Production, ProductionLookup, SessionUser, Transaction } from '../../types'
import AccountPage from '../account/AccountPage'
import JobcardPage from '../jobcard/JobcardPage'
import MasterDataPage from '../master/MasterDataPage'
import AxSqlServerSettingsPage from '../settings/AxSqlServerSettingsPage'
import QrScanner from './QrScanner'

interface TrackingPageProps {
  user: SessionUser
  onLogout: () => void
}

type Mode = 'input' | 'edit' | 'history'
type ScanTarget = 'production' | 'machine'
type ActivePage = 'production' | 'account' | 'jobcard' | 'master' | 'ax-settings'

const SAMPLE_QR = 'P.012026.000002;RTR.2025.DEC.122;LL;NM 0691;Bw;5637232326;5637237732;5637263903;2,500.00;0.00;;'

function nextAvailableOperation(route: Production['route']) {
  const lastCompleted = [...route].reverse().find((step) => step.completed)
  if (lastCompleted?.nextOperationNo) {
    const nextStep = route.find((step) => step.operationNo === lastCompleted.nextOperationNo && !step.completed)
    if (nextStep) return nextStep.operationNo
  }
  return route.find((step) => !step.completed)?.operationNo ?? ''
}

const initialForm = () => ({
  operationNo: '',
  startAt: toLocalDateTime(),
  endAt: toLocalDateTime(new Date(Date.now() + 60 * 60 * 1000).toISOString()),
  quantity: '',
  notes: '',
})

function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16)
    return (character === 'x' ? value : (value & 0x3) | 0x8).toString(16)
  })
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export default function TrackingPage({ user, onLogout }: TrackingPageProps) {
  const [activePage, setActivePage] = useState<ActivePage>('production')
  const visiblePage: ActivePage = user.role === 'admin' ? activePage : 'production'
  const [mode, setMode] = useState<Mode>('input')
  const [editFormOpen, setEditFormOpen] = useState(false)
  const [production, setProduction] = useState<Production | null>(null)
  const [productionId, setProductionId] = useState('')
  const [machine, setMachine] = useState<Machine | null>(null)
  const [qrPayload, setQrPayload] = useState('')
  const [form, setForm] = useState(initialForm)
  const [historyTransactions, setHistoryTransactions] = useState<Transaction[]>([])
  const [historySearch, setHistorySearch] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [scanTarget, setScanTarget] = useState<ScanTarget | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [filterProductionId, setFilterProductionId] = useState('')
  const [filterOperationId, setFilterOperationId] = useState('')
  const [productionSuggestions, setProductionSuggestions] = useState<ProductionLookup[]>([])
  const [operationSuggestions, setOperationSuggestions] = useState<Array<{ operationNo: string; operationId: string | null; operationName: string | null }>>([])
  const [operationLookupOpen, setOperationLookupOpen] = useState(false)
  const [productionLookupPending, setProductionLookupPending] = useState(false)
  const [operationLookupPending, setOperationLookupPending] = useState(false)
  const [lookupError, setLookupError] = useState('')
  const [hasSearchedTransactions, setHasSearchedTransactions] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const idempotencyKey = useRef(createRequestId())
  const matchedProductionId = productionSuggestions.find((item) =>
    item.productionNo.toLowerCase() === filterProductionId.trim().toLowerCase()
      || item.id.toLowerCase() === filterProductionId.trim().toLowerCase())?.id ?? ''
  const filteredOperationSuggestions = operationSuggestions.filter((item) =>
    [item.operationNo, item.operationId, item.operationName].some((v) =>
      (v ?? '').toLowerCase().includes(filterOperationId.trim().toLowerCase()),
    ),
  )
  const filteredHistoryTransactions = useMemo(() => historyTransactions.filter((item) =>
    `${item.productionNo} ${item.machineName} ${item.operationNo} ${item.operatorName} ${item.operatorUsername}`
      .toLowerCase().includes(historySearch.trim().toLowerCase())), [historyTransactions, historySearch])

  useEffect(() => {
    if (mode !== 'edit' || !filterProductionId.trim()) {
      setProductionSuggestions([])
      setProductionLookupPending(false)
      return
    }

    let active = true
    const timer = window.setTimeout(() => {
      setProductionLookupPending(true)
      const query = new URLSearchParams({ search: filterProductionId.trim() })
      api<{ productions: ProductionLookup[] }>(`/productions?${query}`)
        .then((result) => {
          if (!active) return
          setProductionSuggestions(result.productions)
          setLookupError('')
        })
        .catch((reason) => {
          if (!active) return
          setProductionSuggestions([])
          setLookupError(reason instanceof Error ? reason.message : 'Lookup Production ID gagal.')
        })
        .finally(() => {
          if (active) setProductionLookupPending(false)
        })
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [mode, filterProductionId])

  useEffect(() => {
    if (mode !== 'edit' || !matchedProductionId) {
      setOperationSuggestions([])
      setOperationLookupPending(false)
      return
    }

    let active = true
    const timer = window.setTimeout(() => {
      setOperationLookupPending(true)
      api<{ operations: Array<{ operationNo: string; operationId: string | null; operationName: string | null }> }>(`/productions/${encodeURIComponent(matchedProductionId)}/operations`)
        .then((result) => {
          if (!active) return
          setOperationSuggestions(result.operations)
          setLookupError('')
        })
        .catch((reason) => {
          if (!active) return
          setOperationSuggestions([])
          setLookupError(reason instanceof Error ? reason.message : 'Lookup Operation ID gagal.')
        })
        .finally(() => {
          if (active) setOperationLookupPending(false)
        })
    }, 200)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [mode, matchedProductionId])

  const loadHistory = useCallback(async () => {
    setBusy(true)
    setHistoryError('')
    try {
      const result = await api<{ transactions: Transaction[] }>('/transactions')
      setHistoryTransactions(result.transactions)
    } catch (reason) {
      setHistoryError(reason instanceof Error ? reason.message : 'Gagal memuat riwayat transaksi.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (mode === 'history') void loadHistory()
  }, [mode, loadHistory])

  async function loadTransactions() {
    const productionIdentifier = filterProductionId.trim()
    const operationIdentifier = filterOperationId.trim()
    if (!productionIdentifier || !operationIdentifier) {
      setError('Production ID dan Operation ID wajib diisi.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    setHasSearchedTransactions(false)
    try {
      const query = new URLSearchParams({
        productionId: productionIdentifier,
        operationId: operationIdentifier,
      })
      const result = await api<{ transactions: Transaction[] }>(`/transactions?${query}`)
      const editableTransaction = result.transactions.find((item) =>
        user.role === 'admin' || item.userId === user.id)
      if (editableTransaction) {
        await editTransaction(editableTransaction)
      } else {
        setHasSearchedTransactions(true)
        if (result.transactions.length) {
          setError('Transaksi ditemukan, tetapi Anda hanya dapat mengedit transaksi yang dibuat oleh akun Anda.')
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat riwayat.')
    } finally {
      setBusy(false)
    }
  }

  const scan = useCallback(async (value: string) => {
    setScanTarget(null)
    setError('')
    setSuccess('')
    if (scanTarget === 'production') {
      const scannedId = value.split(';')[0]?.trim()
      if (!scannedId) {
        setError('Production ID tidak ditemukan di QR kartu.')
        return
      }
      setProductionId(scannedId)
      setQrPayload(value)
      setProduction(null)
      setMachine(null)
      setForm((current) => ({ ...current, operationNo: '' }))
      setSuccess('QR kartu berhasil dibaca. Tekan Get Data untuk mengambil route dari AX.')
    } else {
      setBusy(true)
      try {
        const result = await api<{ machine: Machine }>('/machines/scan', {
          method: 'POST',
          body: JSON.stringify({ qrPayload: value }),
        })
        if (production?.route.length) {
          const selectedStep = form.operationNo
            ? production.route.find((step) => step.operationNo === form.operationNo)
            : null
          if (selectedStep?.machineGroup && selectedStep.machineGroup.toLowerCase() !== result.machine.group.toLowerCase()) {
            throw new Error(`ResourceGroup mesin (${result.machine.group}) tidak sesuai dengan proses ${selectedStep.operationNo} (${selectedStep.machineGroup}).`)
          }
          if (!selectedStep && !production.route.some((step) => !step.machineGroup || step.machineGroup.toLowerCase() === result.machine.group.toLowerCase())) {
            throw new Error(`ResourceGroup mesin (${result.machine.group}) tidak sesuai dengan proses produksi.`)
          }
        }
        setMachine(result.machine)
        setSuccess(`Mesin ${result.machine.name} siap digunakan.`)
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'QR mesin tidak valid.')
      } finally {
        setBusy(false)
      }
    }
  }, [scanTarget])

  async function getProductionData() {
    setError('')
    setSuccess('')
    if (!productionId || !qrPayload) {
      setError('Scan kartu produksi terlebih dahulu.')
      return
    }
    setBusy(true)
    try {
      const result = await api<{ production: Production }>('/productions/get-data', {
        method: 'POST',
        body: JSON.stringify({ productionId, qrPayload }),
      })
      setProduction(result.production)
      setMachine(null)
      setForm((current) => ({ ...current, operationNo: nextAvailableOperation(result.production.route) }))
      setSuccess('Data produksi dan route berhasil disinkronkan dari AX.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mengambil data produksi dari AX.')
    } finally {
      setBusy(false)
    }
  }

  async function editTransaction(item: Transaction) {
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const result = await api<{ production: Production }>(`/productions/${item.productionId}`)
      setProduction(result.production)
      setProductionId(item.productionNo)
      setQrPayload(item.productionNo)
      setMachine({ id: item.machineId, group: item.machineGroup, name: item.machineName })
      setSelectedId(item.id)
      setForm({
        operationNo: item.operationNo,
        startAt: toLocalDateTime(item.startAt),
        endAt: toLocalDateTime(item.endAt),
        quantity: String(item.quantity),
        notes: item.notes,
      })
      setMode('edit')
      setEditFormOpen(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      setSuccess('Transaksi dimuat untuk diedit.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Transaksi tidak dapat dibuka.')
    } finally {
      setBusy(false)
    }
  }

  function chooseMode(next: Mode) {
    const returningToFilter = next === 'edit' && editFormOpen
    setMode(next)
    setEditFormOpen(false)
    setError('')
    setSuccess('')
    if (next === 'input' || returningToFilter) {
      setSelectedId('')
      setProduction(null)
      setProductionId('')
      setMachine(null)
      setQrPayload('')
      setForm(initialForm())
    }
  }

  async function saveTransaction(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!production || !machine) {
      setError('Scan kartu produksi dan QR mesin terlebih dahulu.')
      return
    }
    setBusy(true)
    try {
      const payload = {
        productionId: production.id,
        machineId: machine.id,
        operationNo: form.operationNo,
        startAt: toIso(form.startAt),
        endAt: toIso(form.endAt),
        quantity: Number(form.quantity),
        notes: form.notes.trim(),
        qrPayload,
        idempotencyKey: idempotencyKey.current,
      }
      const saved = await api<{ transaction: Transaction }>(selectedId ? `/transactions/${selectedId}` : '/transactions', {
        method: selectedId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      if (selectedId) {
        setHistoryTransactions((current) => current.map((item) => item.id === saved.transaction.id ? saved.transaction : item))
      }
      setSuccess(selectedId ? 'Perubahan transaksi berhasil disimpan.' : 'Transaksi proses berhasil disimpan.')
      setSelectedId('')
      setEditFormOpen(false)
      setHasSearchedTransactions(false)
      setProduction(null)
      setProductionId('')
      setMachine(null)
      setQrPayload('')
      setForm(initialForm())
      idempotencyKey.current = createRequestId()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Transaksi gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  function useExampleQr() {
    void scan(SAMPLE_QR)
  }

  async function deleteTransaction(item: Transaction) {
    if (!window.confirm(`Hapus transaksi ${item.productionNo} (${item.operationNo})?`)) return
    setHistoryError('')
    setBusy(true)
    try {
      await api(`/transactions/${item.id}`, { method: 'DELETE' })
      setHistoryTransactions((current) => current.filter((row) => row.id !== item.id))
      setSuccess(`Transaksi ${item.productionNo} berhasil dihapus.`)
    } catch (reason) {
      setHistoryError(reason instanceof Error ? reason.message : 'Gagal menghapus transaksi.')
    } finally {
      setBusy(false)
    }
  }

  function renderTransactionRows(items: Transaction[]) {
    return <div className="transaction-list">{items.map((item) => (
      <article className="transaction-row" key={item.id}>
        <div className="transaction-machine"><Settings2 size={18} /></div>
        <div className="transaction-main"><strong>{item.productionNo}</strong><span>{item.machineName} <i>·</i> {item.operationNo}</span><small>{formatDate(item.startAt)} – {formatDate(item.endAt)}</small><small className="transaction-creator">Dibuat oleh {item.operatorName} (@{item.operatorUsername})</small></div>
        <div className="transaction-quantity"><strong>{formatNumber(item.quantity)}</strong><small>meter</small></div>
        {user.role === 'admin' || item.userId === user.id
          ? <div className="account-actions">
              <button className="edit-button" onClick={() => void editTransaction(item)} aria-label={`Edit transaksi ${item.productionNo}`}><Pencil size={16} /><span>Edit</span></button>
              <button className="account-action-button jobcard-delete-button" onClick={() => void deleteTransaction(item)} disabled={busy} title="Hapus transaksi" aria-label={`Hapus transaksi ${item.productionNo}`}><Trash2 size={16} /></button>
            </div>
          : <span className="read-only-indicator" title="Anda tidak dapat mengedit transaksi pengguna lain"><LockKeyhole size={14} /><span>Read-only</span></span>}
      </article>
    ))}</div>
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="mini-logo">JEFADANE<span>.</span></div>
          <div><strong>Production</strong><small>TRACKING SYSTEM</small></div>
          <button className="sidebar-close icon-button" onClick={() => setMobileMenu(false)} aria-label="Tutup menu"><X size={19} /></button>
        </div>
        <div className="sidebar-section">MENU UTAMA</div>
        <button className={`nav-item ${visiblePage === 'production' && mode === 'input' ? 'active' : ''}`} onClick={() => { setActivePage('production'); chooseMode('input'); setMobileMenu(false) }}><ClipboardList size={18} /> Input Proses Produksi {visiblePage === 'production' && mode === 'input' && <span className="nav-indicator" />}</button>
        <button className={`nav-item ${visiblePage === 'production' && mode === 'edit' ? 'active' : ''}`} onClick={() => { setActivePage('production'); chooseMode('edit'); setMobileMenu(false) }}><Pencil size={18} /> Edit Transaksi {visiblePage === 'production' && mode === 'edit' && <span className="nav-indicator" />}</button>
        <button className={`nav-item ${visiblePage === 'production' && mode === 'history' ? 'active' : ''}`} onClick={() => { setActivePage('production'); chooseMode('history'); setMobileMenu(false) }}><History size={18} /> Riwayat Transaksi {visiblePage === 'production' && mode === 'history' && <span className="nav-indicator" />}</button>
        {user.role === 'admin' && <button className={`nav-item ${visiblePage === 'account' ? 'active' : ''}`} onClick={() => { setActivePage('account'); setMobileMenu(false) }}><UserRound size={18} /> Account {visiblePage === 'account' && <span className="nav-indicator" />}</button>}
        {user.role === 'admin' && <button className={`nav-item ${visiblePage === 'jobcard' ? 'active' : ''}`} onClick={() => { setActivePage('jobcard'); setMobileMenu(false) }}><Database size={18} /> Jobcard {visiblePage === 'jobcard' && <span className="nav-indicator" />}</button>}
        {user.role === 'admin' && <button className={`nav-item ${visiblePage === 'master' ? 'active' : ''}`} onClick={() => { setActivePage('master'); setMobileMenu(false) }}><Factory size={18} /> Produksi &amp; Mesin {visiblePage === 'master' && <span className="nav-indicator" />}</button>}
        {user.role === 'admin' && <button className={`nav-item ${visiblePage === 'ax-settings' ? 'active' : ''}`} onClick={() => { setActivePage('ax-settings'); setMobileMenu(false) }}><Settings2 size={18} /> Konfigurasi AX {visiblePage === 'ax-settings' && <span className="nav-indicator" />}</button>}
        <div className="sidebar-bottom">
          <div className="sidebar-status"><span className="status-dot" /> Sistem terhubung <small>API & Database aktif</small></div>
          <button className="user-card" onClick={onLogout}>
            <div className="avatar"><UserRound size={18} /></div>
            <span><strong>{user.name}</strong><small>{user.shiftName} · Keluar</small></span>
            <LogOut size={16} className="logout-icon" />
          </button>
        </div>
      </aside>
      {mobileMenu && <button className="sidebar-scrim" onClick={() => setMobileMenu(false)} aria-label="Tutup menu" />}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu-button icon-button" onClick={() => setMobileMenu(true)} aria-label="Buka menu"><Menu size={20} /></button>
          <div className="breadcrumb"><span>{visiblePage === 'account' ? 'Pengaturan' : visiblePage === 'jobcard' || visiblePage === 'master' || visiblePage === 'ax-settings' ? 'Administrasi' : 'Operasional'}</span><ChevronDown size={14} /><strong>{visiblePage === 'account' ? 'Account' : visiblePage === 'jobcard' ? 'Jobcard' : visiblePage === 'master' ? 'Produksi & Mesin' : visiblePage === 'ax-settings' ? 'Konfigurasi AX' : mode === 'edit' ? 'Edit Transaksi' : mode === 'history' ? 'Riwayat Transaksi' : 'Input Proses Produksi'}</strong></div>
          <div className="topbar-right"><span className="today-date"><Clock3 size={15} /> {new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</span><div className="top-avatar">{user.name.slice(0, 1).toUpperCase()}</div></div>
        </header>
        <div className="page-wrap">
          {visiblePage === 'account' ? <AccountPage user={user} /> : visiblePage === 'jobcard' ? <JobcardPage /> : visiblePage === 'master' ? <MasterDataPage /> : visiblePage === 'ax-settings' ? <AxSqlServerSettingsPage /> : <>
          <section className="page-heading">
            <div><span className="eyebrow blue-eyebrow">JEFADANE · PRODUKSI</span><h1>{mode === 'input' ? 'Input Proses Produksi' : mode === 'edit' ? 'Edit Transaksi' : 'Riwayat Transaksi'}</h1><p>{mode === 'input' ? 'Catat dan pantau setiap proses produksi dengan akurat.' : mode === 'edit' ? 'Pilih Production ID dan Operation ID untuk mengedit transaksi.' : 'Lihat dan cari transaksi produksi yang sudah tersimpan.'}</p></div>
            <div className="heading-badge"><span className="status-dot" /> {user.shiftId ? 'SHIFT AKTIF' : 'AKSES'} <strong>{user.shiftName}</strong></div>
          </section>

          <section className="work-card">
            <div className="mode-tabs">
              <button className={mode === 'input' ? 'mode-tab selected' : 'mode-tab'} onClick={() => chooseMode('input')}><FilePlus2 size={16} /> Input Baru</button>
              <button className={mode === 'edit' ? 'mode-tab selected' : 'mode-tab'} onClick={() => chooseMode('edit')}><ArrowDownUp size={16} /> Edit Transaksi</button>
              <button className={mode === 'history' ? 'mode-tab selected' : 'mode-tab'} onClick={() => chooseMode('history')}><History size={16} /> Riwayat Transaksi</button>
            </div>

            {mode === 'input' || editFormOpen ? (
              <form className="tracking-form" onSubmit={saveTransaction}>
                <div className="section-title"><span className="section-number">01</span><div><h2>Informasi Produksi</h2><p>Scan QR pada kartu proses produksi untuk memuat data.</p></div></div>
                <div className={`scan-card ${productionId ? 'scan-success' : ''}`}>
                  <div className="scan-icon"><QrCode size={24} /></div>
                  <div className="scan-copy"><strong>{productionId ? 'Kartu Produksi Terbaca' : 'Scan Kartu Produksi'}</strong><span>{productionId || 'Arahkan QR kartu produksi ke kamera'}</span></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    {productionId && <button type="button" className="get-data-button" style={{ margin: 0 }} onClick={() => void getProductionData()} disabled={busy}>{busy ? <><RefreshCw size={15} className="spin" /> Mengambil data...</> : <><RefreshCw size={15} /> Get Data dari AX</>}</button>}
                    <button type="button" className="scan-action" onClick={() => setScanTarget('production')} aria-label="Scan kartu produksi" disabled={busy}><QrCode size={21} /></button>
                  </div>
                </div>
                {!productionId && <button type="button" className="demo-link" onClick={useExampleQr}>Gunakan QR contoh untuk mencoba <ArrowRight size={13} /></button>}

                {production && (
                  <div className="production-panel">
                    <div className="panel-heading"><span><ClipboardList size={16} /> Data Kartu Produksi</span><span className="production-tag">AKTIF</span></div>
                    <div className="production-grid">
                      <div><small>No. OP</small><strong>{production.productionNo}</strong></div>
                      <div><small>No. DO</small><strong>{production.doNo || production.jobNo}</strong></div>
                      <div><small>Motif</small><strong>{production.motif}</strong></div>
                      <div><small>Warna</small><strong>{production.color}</strong></div>
                      <div><small>Buyer</small><strong>{production.buyer}</strong></div>
                      <div><small>Order Qty</small><strong>{formatNumber(production.orderQty)} <i>m</i></strong></div>
                      <div className="production-wide"><small>Konstruksi</small><strong>{production.construction}</strong></div>
                    </div>
                    <div className="route-row"><strong>PROSES PRODUKSI</strong>{production.route.map((item, index) => <span key={item.operationNo} className="route-chip"><b>{String(index + 1).padStart(2, '0')}</b>{item.operationNo} · {item.operationId || '-'} · {item.operationName || '-'}</span>)}</div>
                  </div>
                )}

                <div className="section-title section-title-process"><span className="section-number">02</span><div><h2>Detail Proses Mesin</h2><p>Pilih mesin dan lengkapi detail waktu proses.</p></div></div>
                <div className="form-grid" style={{ marginBottom: '0.75rem' }}>
                  <label className="field field-full"><span>Operation Number <b>*</b></span>
                    <select value={form.operationNo} onChange={(event) => setForm({ ...form, operationNo: event.target.value })} required disabled={busy || Boolean(selectedId)}>
                      <option value="">Pilih operation</option>
                      {production?.route.map((step) => (
                        <option key={step.operationNo} value={step.operationNo} disabled={Boolean(!selectedId && step.completed)}>
                          {step.operationNo} · {step.operationId || '-'} · {step.operationName || '-'}{!selectedId && step.completed ? ' (Sudah diinput)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className={`scan-card machine-card ${machine ? 'scan-success' : ''}`}>
                  <div className="machine-icon"><Settings2 size={21} /></div>
                  <div className="scan-copy"><strong>{machine ? machine.name : 'Scan QR Mesin'}</strong><span>{machine ? `Group ${machine.group} · ${machine.id}` : 'Pindai label QR pada mesin yang digunakan'}</span></div>
                  <button type="button" className="scan-action" onClick={() => setScanTarget('machine')} aria-label="Scan QR mesin"><QrCode size={20} /></button>
                </div>
                {machine && <button type="button" className="machine-change" onClick={() => setScanTarget('machine')}>Ganti mesin</button>}
                <div className="form-grid">
                  <label className="field"><span>Start Date &amp; Time <b>*</b></span><input type="datetime-local" value={form.startAt} onChange={(event) => setForm({ ...form, startAt: event.target.value })} required disabled={!machine || busy} /></label>
                  <label className="field"><span>End Date &amp; Time <b>*</b></span><input type="datetime-local" value={form.endAt} onChange={(event) => setForm({ ...form, endAt: event.target.value })} required disabled={!machine || busy} /></label>
                  <label className="field field-full"><span>Qty Proses <b>*</b></span><div className="quantity-input"><input inputMode="decimal" type="number" min="0.01" step="0.01" placeholder="Masukkan jumlah produksi" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required disabled={!machine || busy} /><span>meter</span></div></label>
                  <label className="field field-full"><span>Catatan <small>(opsional, maks. 100 karakter)</small></span><textarea rows={2} maxLength={100} placeholder="Tambahkan keterangan proses, kendala, atau catatan..." value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} disabled={!machine || busy} /></label>
                </div>
                {(error || success) && <div className={error ? 'notice error-notice' : 'notice success-notice'} role={error ? 'alert' : 'status'}>{error ? <X size={16} /> : <Check size={16} />}{error || success}</div>}
                <div className="form-footer"><span><b>*</b> Wajib diisi</span><button type="submit" className="primary-button save-button" disabled={busy}>{busy ? <><RefreshCw size={16} className="spin" /> Menyimpan...</> : <><Save size={16} /> {selectedId ? 'Simpan Perubahan' : 'Simpan Transaksi'}</>}</button></div>
              </form>
            ) : mode === 'edit' ? (
              <div className="history-panel">
                <div className="history-heading"><div><h2>Edit Transaksi</h2><p>Masukkan Production ID dan Operation ID, lalu tekan OK untuk melihat transaksi.</p></div></div>
                <form className="transaction-filter" onSubmit={(event) => { event.preventDefault(); void loadTransactions() }}>
                  <div className="transaction-filter-grid">
                    <label className="field"><span>Production ID / No. OP <b>*</b></span><div className="lookup-input"><input value={filterProductionId} onChange={(event) => { setFilterProductionId(event.target.value); setFilterOperationId(''); setOperationLookupOpen(false); setProductionSuggestions([]); setOperationSuggestions([]); setProductionLookupPending(Boolean(event.target.value.trim())); setLookupError(''); setHasSearchedTransactions(false) }} placeholder="Ketik untuk mencari Production ID" required disabled={busy} />{filterProductionId.trim() && !matchedProductionId && <div className="lookup-options" role="listbox">{productionLookupPending ? <span className="lookup-message">Mencari Production ID...</span> : productionSuggestions.length ? productionSuggestions.map((item) => <button key={item.id} type="button" role="option" onMouseDown={(event) => event.preventDefault()} onClick={() => { setFilterProductionId(item.productionNo); setFilterOperationId(''); setProductionSuggestions([item]); setOperationSuggestions([]); setOperationLookupOpen(true); setLookupError(''); setHasSearchedTransactions(false) }}>{item.productionNo}</button>) : <span className="lookup-message">Production ID tidak ditemukan.</span>}</div>}</div></label>
                    <label className="field"><span>Operation ID / Number <b>*</b></span><div className="lookup-input"><input value={filterOperationId} onFocus={() => setOperationLookupOpen(true)} onBlur={() => setOperationLookupOpen(false)} onChange={(event) => { setFilterOperationId(event.target.value); setOperationLookupOpen(true); setHasSearchedTransactions(false) }} placeholder={matchedProductionId ? 'Ketik untuk mencari Operation ID' : 'Pilih Production ID terlebih dahulu'} required disabled={busy || !matchedProductionId} />{matchedProductionId && operationLookupOpen && <div className="lookup-options" role="listbox">{operationLookupPending ? <span className="lookup-message">Mencari Operation ID...</span> : filteredOperationSuggestions.length ? filteredOperationSuggestions.map((operation) => <button key={operation.operationNo} type="button" role="option" onMouseDown={(event) => event.preventDefault()} onClick={() => { setFilterOperationId(operation.operationNo); setOperationLookupOpen(false); setHasSearchedTransactions(false) }}>{operation.operationNo} · {operation.operationId || '-'} · {operation.operationName || '-'}</button>) : <span className="lookup-message">Operation ID tidak ditemukan untuk Production ini.</span>}</div>}</div></label>
                  </div>
                  <button type="submit" className="primary-button transaction-filter-button" disabled={busy}>{busy ? <><RefreshCw size={15} className="spin" /> Mencari...</> : <><Search size={15} /> OK</>}</button>
                </form>
                {lookupError && <div className="notice error-notice"><X size={16} />{lookupError}</div>}
                {success && <div className="notice success-notice"><Check size={16} />{success}</div>}
                {hasSearchedTransactions && !error && <div className="empty-state"><History size={27} /><strong>Transaksi tidak ditemukan</strong><span>Tidak ada transaksi yang dapat dibuka untuk Production ID dan Operation ID tersebut.</span></div>}
                {error && <div className="notice error-notice"><X size={16} />{error}</div>}
              </div>
            ) : (
              <div className="history-panel">
                <div className="history-heading"><div><h2>Riwayat Transaksi</h2><p>Transaksi terbaru yang sudah tersimpan.</p></div><button type="button" className="refresh-button" onClick={() => void loadHistory()} disabled={busy}><RefreshCw size={15} className={busy ? 'spin' : ''} /> Perbarui</button></div>
                <label className="search-field"><Search size={17} /><input placeholder="Cari no. produksi, mesin, operation, operator..." value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} /></label>
                {filteredHistoryTransactions.length ? renderTransactionRows(filteredHistoryTransactions) : <div className="empty-state"><History size={27} /><strong>{historySearch ? 'Transaksi tidak ditemukan' : 'Belum ada transaksi'}</strong><span>{historySearch ? 'Tidak ada transaksi yang cocok dengan pencarian.' : 'Transaksi yang sudah disimpan akan tampil di sini.'}</span>{!historySearch && <button className="text-button" onClick={() => chooseMode('input')}><Plus size={15} /> Input transaksi baru</button>}</div>}
                {historyError && <div className="notice error-notice"><X size={16} />{historyError}</div>}
              </div>
            )}
          </section>
          <footer className="app-footer"><span>© 2026 JEFADANE</span><span><Smartphone size={14} /> JEFADANE Production Tracking <i>•</i> v1.0.0</span></footer>
          </>}
        </div>
      </main>
      {scanTarget && <QrScanner title={scanTarget === 'production' ? 'Scan Kartu Produksi' : 'Scan QR Mesin'} onScan={scan} onClose={() => setScanTarget(null)} />}
    </div>
  )
}
