import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, sessionExpiresIn, UNAUTHORIZED_EVENT } from '../lib/api'
import type { ProfilePatch, RegisterInput, User } from '../types'

interface AuthState {
  user: User | null
  loading: boolean
  /** Set when the user was signed out because their token expired. */
  sessionExpired: boolean
  login: (login: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
  updateUser: (patch: ProfilePatch) => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)

  useEffect(() => {
    api.me().then((u) => {
      setUser(u)
      setLoading(false)
    })
  }, [])

  // Sign out when the server rejects the token or it reaches its expiry time.
  useEffect(() => {
    const expire = () => {
      api.logout()
      setUser(null)
      setSessionExpired(true)
    }
    window.addEventListener(UNAUTHORIZED_EVENT, expire)
    let timer: ReturnType<typeof setTimeout> | undefined
    const ms = user ? sessionExpiresIn() : null
    if (ms !== null) timer = setTimeout(expire, Math.max(0, Math.min(ms, 2 ** 31 - 1)))
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, expire)
      clearTimeout(timer)
    }
  }, [user])

  const login = useCallback(async (loginName: string, password: string) => {
    setUser(await api.login(loginName, password))
    setSessionExpired(false)
  }, [])
  const register = useCallback(async (input: RegisterInput) => {
    setUser(await api.register(input))
    setSessionExpired(false)
  }, [])
  const logout = useCallback(() => {
    api.logout()
    setUser(null)
  }, [])
  const updateUser = useCallback(async (patch: ProfilePatch) => {
    setUser(await api.updateProfile(patch))
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, sessionExpired, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
