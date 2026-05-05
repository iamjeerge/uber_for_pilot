import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Map,
  Clipboard,
  ShieldAlert,
  LogOut,
  PlaneTakeoff,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/missions', icon: Clipboard, label: 'Missions' },
  { to: '/pilots', icon: Users, label: 'Pilots' },
  { to: '/compliance', icon: ShieldAlert, label: 'Compliance' },
  { to: '/map', icon: Map, label: 'Live Map' },
]

export function Layout() {
  const { coordinator, logout } = useAuth()

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col">
        {/* Logo */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <PlaneTakeoff className="w-6 h-6 text-blue-700" />
          <span className="font-semibold text-slate-900">OpsCommand</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 space-y-1 px-3">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="px-4 py-3 border-t border-slate-200">
          <p className="text-sm font-medium text-slate-800 truncate">{coordinator?.full_name}</p>
          <p className="text-xs text-slate-500 truncate mb-2">{coordinator?.email}</p>
          <button
            onClick={logout}
            className="flex items-center gap-2 text-xs text-slate-500 hover:text-red-600 transition-colors"
          >
            <LogOut className="w-3 h-3" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
