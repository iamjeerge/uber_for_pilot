import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { MissionStatusBadge } from '@/components/MissionStatusBadge'
import { useMissions } from '@/hooks/useApi'
import { formatDate } from '@/lib/utils'
import type { MissionStatus } from '@/types'

const STATUSES: MissionStatus[] = ['DRAFT', 'BRIEFED', 'DISPATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

type ViewMode = 'kanban' | 'table'

export function MissionBoard() {
  const [view, setView] = useState<ViewMode>('table')
  const { data: missions = [], isLoading } = useMissions()

  const grouped = STATUSES.reduce<Record<MissionStatus, typeof missions>>((acc, s) => {
    acc[s] = missions.filter((m) => m.status === s)
    return acc
  }, {} as Record<MissionStatus, typeof missions>)

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Missions</h1>
          <p className="text-slate-500 text-sm mt-1">{missions.length} total</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-slate-300 overflow-hidden text-sm">
            <button
              onClick={() => setView('table')}
              className={`px-3 py-1.5 ${view === 'table' ? 'bg-blue-700 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Table
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`px-3 py-1.5 ${view === 'kanban' ? 'bg-blue-700 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Kanban
            </button>
          </div>
          <Link to="/missions/new">
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1" /> New Mission
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      ) : view === 'kanban' ? (
        /* Kanban view */
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 overflow-x-auto pb-4">
          {STATUSES.map((status) => (
            <div key={status} className="min-w-40">
              <div className="flex items-center gap-2 mb-2">
                <MissionStatusBadge status={status} />
                <span className="text-xs text-slate-500">{grouped[status].length}</span>
              </div>
              <div className="space-y-2">
                {grouped[status].map((m) => (
                  <Link key={m.id} to={`/missions/${m.id}`}>
                    <Card className="p-3 hover:shadow-md transition-shadow cursor-pointer">
                      <p className="text-xs font-medium text-slate-800 line-clamp-2">{m.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{formatDate(m.created_at)}</p>
                    </Card>
                  </Link>
                ))}
                {grouped[status].length === 0 && (
                  <div className="border-2 border-dashed border-slate-200 rounded-lg p-3 text-center text-xs text-slate-400">
                    Empty
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Table view */
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Title</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Type</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Status</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Scheduled</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Created</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {missions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      No missions yet. <Link to="/missions/new" className="text-blue-600 hover:underline">Create one</Link>
                    </td>
                  </tr>
                ) : (
                  missions.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-medium text-slate-900">{m.title}</td>
                      <td className="px-6 py-4 text-slate-500">{m.mission_type}</td>
                      <td className="px-6 py-4"><MissionStatusBadge status={m.status} /></td>
                      <td className="px-6 py-4 text-slate-500">{m.scheduled_at ? formatDate(m.scheduled_at) : '—'}</td>
                      <td className="px-6 py-4 text-slate-500">{formatDate(m.created_at)}</td>
                      <td className="px-6 py-4">
                        <Link to={`/missions/${m.id}`} className="text-slate-400 hover:text-blue-600">
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
