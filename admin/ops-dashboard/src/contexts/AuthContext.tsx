import React, { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

interface Coordinator {
  id: string
  email: string
  full_name: string
}

interface AuthContextValue {
  coordinator: Coordinator | null
  token: string | null
  login: (token: string, coordinator: Coordinator) => void
  logout: () => void
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function getStoredCoordinator(): Coordinator | null {
  try {
    const raw = localStorage.getItem('coordinator')
    return raw ? (JSON.parse(raw) as Coordinator) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem('access_token'))
  const [coordinator, setCoordinator] = useState<Coordinator | null>(getStoredCoordinator)

  function login(accessToken: string, coord: Coordinator) {
    localStorage.setItem('access_token', accessToken)
    localStorage.setItem('coordinator', JSON.stringify(coord))
    setToken(accessToken)
    setCoordinator(coord)
  }

  function logout() {
    localStorage.removeItem('access_token')
    localStorage.removeItem('coordinator')
    setToken(null)
    setCoordinator(null)
  }

  return (
    <AuthContext.Provider value={{ coordinator, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
