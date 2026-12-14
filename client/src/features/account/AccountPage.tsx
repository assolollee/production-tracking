import { useCallback, useEffect, useState } from 'react'
import { Check, KeyRound, Pencil, Plus, RefreshCw, Save, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react'
import { api } from '../../lib/api'
import type { SessionUser, Shift } from '../../types'

interface Account {
  id: string
  username: string
  fullName: string
  role: 'admin' | 'operator'
  active: boolean
  shiftId: string | null
  shiftName: string | null
}

interface AccountPageProps {
  user: SessionUser
}

interface AccountDraft {
  id: string
  username: string
  fullName: string
  role: 'admin' | 'operator'
  shiftId: string
  active: boolean
  password: string
}

const blankDraft = (shiftId = ''): AccountDraft => ({
  id: '',
  username: '',
  fullName: '',
  role: 'operator',
  shiftId,
  active: true,
  password: '',
})

export default function AccountPage({ user }: AccountPageProps) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [draft, setDraft] = useState<AccountDraft | null>(null)
  const [resetTarget, setResetTarget] = useState<Account | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const loadAccounts = useCallback(async () => {
    setError('')
    try {
      const result = await api<{ users: Account[]; shifts: Shift[] }>('/accounts')
      setAccounts(result.users)
      setShifts(result.shifts)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat data akun.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadAccounts() }, [loadAccounts])

  function openCreate() {
    setError('')
    setSuccess('')
    setDraft(blankDraft(shifts[0]?.id ?? ''))
  }

  function openEdit(account: Account) {
    setError('')
    setSuccess('')
    setDraft({
      id: account.id,
      username: account.username,
      fullName: account.fullName,
      role: account.role,
      shiftId: account.shiftId ?? '',
      active: account.active,
      password: '',
    })
  }

  async function saveAccount(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const payload = {
        username: draft.username,
        fullName: draft.fullName,
        role: draft.role,
        shiftId: draft.role === 'operator' ? draft.shiftId : null,
        active: draft.active,
        ...(!draft.id ? { password: draft.password } : {}),
      }
      await api(draft.id ? `/accounts/${draft.id}` : '/accounts', {
        method: draft.id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      setDraft(null)
      setSuccess(draft.id ? 'Akun berhasil diperbarui.' : 'Akun baru berhasil dibuat.')
      await loadAccounts()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Akun gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword(event: React.FormEvent) {
    event.preventDefault()
    if (!resetTarget) return
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password tidak sama.')
      return
    }
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      await api(`/accounts/${resetTarget.id}/password`, {
        method: 'PUT',
        body: JSON.stringify({ password: newPassword }),
      })
      setSuccess(`Password ${resetTarget.username} berhasil direset.`)
      setResetTarget(null)
      setNewPassword('')
      setConfirmPassword('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Password gagal direset.')
    } finally {
      setBusy(false)
    }
  }

  const activeCount = accounts.filter((account) => account.active).length

  return (
    <>
      <section className="page-heading account-page-heading">
        <div><span className="eyebrow blue-eyebrow">PENGATURAN · KEAMANAN</span><h1>Account</h1><p>Kelola user login, role, shift terakhir, dan reset password.</p></div>
        <button className="primary-button account-add-button" onClick={openCreate}><Plus size={16} /> Tambah User</button>
      </section>

      <div className="account-stats">
        <div className="account-stat-card"><span className="account-stat-icon"><UsersRound size={18} /></span><span><small>Total akun</small><strong>{accounts.length}</strong></span></div>
        <div className="account-stat-card"><span className="account-stat-icon active-stat"><Check size={18} /></span><span><small>Akun aktif</small><strong>{activeCount}</strong></span></div>
        <div className="account-stat-card"><span className="account-stat-icon role-stat"><ShieldCheck size={18} /></span><span><small>Role tersedia</small><strong>Admin · Operator</strong></span></div>
      </div>

      <section className="account-card">
        <header className="account-card-header">
          <div><h2>Daftar User</h2><p>Shift operator diperbarui setiap kali berhasil login.</p></div>
          <button className="refresh-button" onClick={() => void loadAccounts()} disabled={loading}><RefreshCw size={15} /> Perbarui</button>
        </header>
        {error && !draft && !resetTarget && <div className="notice error-notice"><X size={16} />{error}</div>}
        {success && <div className="notice success-notice"><Check size={16} />{success}</div>}
        {loading ? <div className="account-loading"><RefreshCw size={18} className="spin" /> Memuat akun...</div> : accounts.length ? (
          <div className="account-table-wrap">
            <table className="account-table">
              <thead><tr><th>User</th><th>Role</th><th>Shift</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>{accounts.map((account) => (
                <tr key={account.id}>
                  <td><span className="account-user-cell"><span className="account-avatar"><UserRound size={16} /></span><span><strong>{account.fullName}</strong><small>@{account.username}</small></span></span></td>
                  <td><span className={`role-pill ${account.role}`}>{account.role === 'admin' ? 'Admin' : 'Operator'}</span></td>
                  <td>{account.shiftName ?? <span className="no-shift">Tidak perlu shift</span>}</td>
                  <td><span className={`account-status ${account.active ? 'enabled' : 'disabled'}`}><i />{account.active ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td><div className="account-actions">
                    <button className="account-action-button" onClick={() => openEdit(account)} title="Edit akun" aria-label={`Edit ${account.username}`}><Pencil size={15} /></button>
                    <button className="account-action-button" onClick={() => { setError(''); setResetTarget(account) }} title="Reset password" aria-label={`Reset password ${account.username}`}><KeyRound size={15} /></button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="account-empty"><UsersRound size={26} /><strong>Belum ada user</strong><span>Tambahkan user untuk mulai mengatur akses login.</span></div>}
      </section>

      <div className="account-note"><ShieldCheck size={16} /><span>Operator dapat memilih shift aktif saat login. Shift pada akun menunjukkan shift terakhir yang digunakan; admin tidak memerlukan shift.</span></div>

      {draft && (
        <div className="modal-backdrop" role="presentation" onClick={() => setDraft(null)}>
          <section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-form-title" onClick={(event) => event.stopPropagation()}>
            <header className="account-modal-header"><div><span className="scanner-kicker">MANAJEMEN USER</span><h2 id="account-form-title">{draft.id ? 'Edit Akun' : 'Tambah User'}</h2></div><button className="icon-button" onClick={() => setDraft(null)} aria-label="Tutup form"><X size={19} /></button></header>
            <form className="account-form" onSubmit={saveAccount}>
              <label className="field"><span>Username <b>*</b></span><input value={draft.username} onChange={(event) => setDraft({ ...draft, username: event.target.value })} required minLength={3} maxLength={60} disabled={Boolean(draft.id)} placeholder="contoh: operator1" /></label>
              <label className="field"><span>Nama lengkap <b>*</b></span><input value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} required maxLength={120} placeholder="Nama user" /></label>
              <label className="field"><span>Role <b>*</b></span><select value={draft.role} onChange={(event) => { const role = event.target.value === 'admin' ? 'admin' : 'operator'; setDraft({ ...draft, role, shiftId: role === 'admin' ? '' : draft.shiftId }) }} disabled={draft.id === user.id}><option value="operator">Operator</option><option value="admin">Admin</option></select></label>
              {draft.role === 'operator' && <label className="field"><span>Shift terakhir / awal <b>*</b></span><select value={draft.shiftId} onChange={(event) => setDraft({ ...draft, shiftId: event.target.value })} required><option value="">Pilih shift</option>{shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}</select></label>}
              {!draft.id && <label className="field"><span>Password awal <b>*</b></span><input type="password" autoComplete="new-password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} required minLength={10} maxLength={100} placeholder="Minimal 10 karakter" /></label>}
              {draft.id && <label className="account-checkbox"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} disabled={draft.id === user.id} /><span>Akun aktif dan dapat login</span></label>}
              {error && <div className="notice error-notice"><X size={16} />{error}</div>}
              <footer className="account-modal-footer"><button type="button" className="secondary-button" onClick={() => { setDraft(null); setError('') }}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : <><Save size={15} /> Simpan Akun</>}</button></footer>
            </form>
          </section>
        </div>
      )}

      {resetTarget && (
        <div className="modal-backdrop" role="presentation" onClick={() => setResetTarget(null)}>
          <section className="account-modal reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-password-title" onClick={(event) => event.stopPropagation()}>
            <header className="account-modal-header"><div><span className="scanner-kicker">KEAMANAN AKUN · @{resetTarget.username}</span><h2 id="reset-password-title">Reset Password</h2></div><button className="icon-button" onClick={() => setResetTarget(null)} aria-label="Tutup reset password"><X size={19} /></button></header>
            <form className="account-form" onSubmit={resetPassword}>
              <label className="field"><span>Password baru <b>*</b></span><input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={10} maxLength={100} placeholder="Minimal 10 karakter" /></label>
              <label className="field"><span>Konfirmasi password <b>*</b></span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={10} maxLength={100} placeholder="Ketik ulang password baru" /></label>
              {error && <div className="notice error-notice"><X size={16} />{error}</div>}
              <footer className="account-modal-footer"><button type="button" className="secondary-button" onClick={() => { setResetTarget(null); setError('') }}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Memproses...' : <><KeyRound size={15} /> Reset Password</>}</button></footer>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
