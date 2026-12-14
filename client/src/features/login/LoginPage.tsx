import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, Factory, LockKeyhole, UserRound } from 'lucide-react'
import { api } from '../../lib/api'
import type { SessionUser, Shift } from '../../types'

interface LoginPageProps {
  onLogin: (token: string, user: SessionUser) => void
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [shiftRequired, setShiftRequired] = useState(false)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [shiftId, setShiftId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api<{ token?: string; user?: SessionUser; requiresShift?: boolean; shifts?: Shift[] }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password, ...(shiftRequired ? { shiftId } : {}) }),
      })
      if (result.requiresShift) {
        setShifts(result.shifts ?? [])
        setShiftId('')
        setShiftRequired(true)
        return
      }
      if (!result.token || !result.user) throw new Error('Respons login tidak lengkap.')
      onLogin(result.token, result.user)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login gagal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-shell">
      <div className="login-photo" />
      <div className="login-overlay" />
      <header className="brand-lockup">
        <div className="brand-mark">JEFADANE<span>.</span></div>
      </header>
      <section className="login-intro">
        <div className="eyebrow"><Factory size={15} /> SISTEM OPERASIONAL</div>
        <h1>Production<br />Tracking</h1>
        <p>Input Proses Produksi</p>
      </section>
      <form className="login-card" onSubmit={submit}>
        <label className="input-icon">
          <UserRound size={18} />
          <input autoComplete="username" placeholder="Username" value={username} onChange={(event) => { setUsername(event.target.value); setShiftRequired(false); setShifts([]); setShiftId(''); setError('') }} required />
        </label>
        <label className="input-icon">
          <LockKeyhole size={18} />
          <input autoComplete="current-password" placeholder="Password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => { setPassword(event.target.value); setShiftRequired(false); setShifts([]); setShiftId(''); setError('') }} required />
          <button className="icon-button" type="button" aria-label="Tampilkan password" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>
        {shiftRequired && (
          <label className="field login-shift-field">
            <span>Shift <b>*</b></span>
            <select value={shiftId} onChange={(event) => setShiftId(event.target.value)} required>
              <option value="">Pilih shift</option>
              {shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
            </select>
          </label>
        )}
        <p className="login-hint">Shift operator mengikuti penugasan akun. Admin tidak memerlukan shift.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button login-submit" disabled={busy || (shiftRequired && !shiftId)}>
          {busy ? 'Memeriksa...' : <>Masuk <ArrowRight size={17} /></>}
        </button>
      </form>
      <footer className="login-footer">JEFADANE <span>•</span> v1.0.0</footer>
    </main>
  )
}
