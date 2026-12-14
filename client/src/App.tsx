import { useEffect, useState } from 'react'
import { api } from './lib/api'
import LoginPage from './features/login/LoginPage'
import TrackingPage from './features/tracking/TrackingPage'
import type { SessionUser } from './types'

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const token = localStorage.getItem('jefadane-token')
    const sessionRequest = token ? api<{ user: SessionUser }>('/auth/me').catch(() => null) : Promise.resolve(null)
    sessionRequest.then((session) => {
      if (!active) return
      if (session) setUser(session.user)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  function login(token: string, nextUser: SessionUser) {
    localStorage.setItem('jefadane-token', token)
    setUser(nextUser)
  }

  function logout() {
    localStorage.removeItem('jefadane-token')
    setUser(null)
  }

  if (loading) return <div className="loading-screen"><div className="loading-logo">JEFADANE<span>.</span></div><div className="loading-line" /></div>
  return user ? <TrackingPage user={user} onLogout={logout} /> : <LoginPage onLogin={login} />
}
