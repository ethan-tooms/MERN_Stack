import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, sessionExpiresIn, UNAUTHORIZED_EVENT, type RegisterResult } from '../lib/api'
import type { ProfilePatch, RegisterInput, User } from '../types'

interface AuthState {
  user: User | null
  loading: boolean
  /** Set when the user was signed out because their token expired. */
  sessionExpired: boolean
  login: (login: string, password: string) => Promise<void>
  /** Creates the account. Usually the email must be verified next (see verifyEmail). */
  register: (input: RegisterInput) => Promise<RegisterResult>
  /** Enters the 6-digit code from the sign-up email and signs the user in. */
  verifyEmail: (login: string, code: string) => Promise<void>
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
      // Pick up changes made in the phone app (bag, phone, name) without blocking the first paint.
      if (u) api.refreshMe().then((fresh) => fresh && setUser(fresh))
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
    const result = await api.register(input)
    if (result.user) {
      setUser(result.user)
      setSessionExpired(false)
    }
    return result
  }, [])
  const verifyEmail = useCallback(async (loginName: string, code: string) => {
    setUser(await api.verifyEmail(loginName, code))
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
    <AuthContext.Provider value={{ user, loading, sessionExpired, login, register, verifyEmail, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
