import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Login } from '@/pages/Login'
import { Dashboard } from '@/pages/Dashboard'
import { Pilots } from '@/pages/Pilots'
import { PilotDetail } from '@/pages/PilotDetail'
import { MissionBoard } from '@/pages/MissionBoard'
import { MissionDetail } from '@/pages/MissionDetail'
import { MissionNew } from '@/pages/MissionNew'
import { Compliance } from '@/pages/Compliance'
import { LiveMap } from '@/pages/LiveMap'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
})

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="pilots" element={<Pilots />} />
        <Route path="pilots/:id" element={<PilotDetail />} />
        <Route path="missions" element={<MissionBoard />} />
        <Route path="missions/new" element={<MissionNew />} />
        <Route path="missions/:id" element={<MissionDetail />} />
        <Route path="compliance" element={<Compliance />} />
        <Route path="map" element={<LiveMap />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
