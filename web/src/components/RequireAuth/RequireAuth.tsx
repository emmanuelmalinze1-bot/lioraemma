import { useEffect, useState } from 'react'

import { navigate, useLocation } from '@redwoodjs/router'

import { AUTH_CHANGE_EVENT, loadAppState, waitForAuthReady } from 'src/lib/appState'

type RequireAuthProps = {
  children: React.ReactNode
  adminOnly?: boolean
}

const RequireAuth = ({ children, adminOnly }: RequireAuthProps) => {
  const { pathname } = useLocation()
  const [ready, setReady] = useState(false)
  const [state, setState] = useState(() => loadAppState())

  useEffect(() => {
    let mounted = true
    waitForAuthReady().then(() => {
      if (mounted) {
        setState(loadAppState())
        setReady(true)
      }
    })
    const sync = () => setState(loadAppState())
    window.addEventListener(AUTH_CHANGE_EVENT, sync)
    return () => {
      mounted = false
      window.removeEventListener(AUTH_CHANGE_EVENT, sync)
    }
  }, [])

  const user = state.user
  const blocked = !!user?.blocked
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    if (!ready) return
    if (!user || blocked) {
      navigate('/auth', { replace: true })
      return
    }
    if (adminOnly && !isAdmin) {
      navigate('/home', { replace: true })
    }
  }, [ready, user, blocked, adminOnly, isAdmin, pathname])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050608] text-[13px] text-[#8b95a5]">
        Loading...
      </div>
    )
  }

  if (!user || blocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050608] text-[13px] text-[#8b95a5]">
        Redirecting to sign in...
      </div>
    )
  }

  if (adminOnly && !isAdmin) return null

  return <>{children}</>
}

export default RequireAuth
