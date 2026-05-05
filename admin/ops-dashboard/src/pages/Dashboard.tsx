import { Users, Clipboard, AlertCircle, Activity } from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useDashboardStats } from '@/hooks/useApi'
import { formatDateTime } from '@/lib/utils'
import type { MissionStatus } from '@/types'

const STATUS_COLORS: Record<MissionStatus, string> = {
  DRAFT: '#a78bfa',
  BRIEFED: '#60a5fa',
  DISPATCHED: '#fbbf24',
  IN_PROGRESS: '#34d399',
  COMPLETED: '#94a3b8',
  CANCELLED: '#f87171',
}

function StatCard({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  color: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-5">
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="text-2xl font-bold text-slate-900">{value}</p>
          <p className="text-sm text-slate-500">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const { data, isLoading } = useDashboardStats()

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
      </div>
    )
  }

  const chartData = data
    ? Object.entries(data.mission_status_distribution)
        .filter(([, count]) => count > 0)
        .map(([status, count]) => ({ name: status, value: count }))
    : []

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">Operations overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={Clipboard}
          label="Active Missions"
          value={data?.active_missions ?? 0}
          color="bg-blue-500"
        />
        <StatCard
          icon={Users}
          label="Pilots Online"
          value={data?.pilots_online ?? 0}
          color="bg-green-500"
        />
        <StatCard
          icon={AlertCircle}
          label="Pending Verifications"
          value={data?.pending_verifications ?? 0}
          color="bg-yellow-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status chart */}
        <Card>
          <CardHeader>
            <CardTitle>Mission Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_COLORS[entry.name as MissionStatus] ?? '#94a3b8'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">No mission data</p>
            )}
          </CardContent>
        </Card>

        {/* Activity feed */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-500" />
              <CardTitle>Recent Activity</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data?.recent_activity && data.recent_activity.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {data.recent_activity.slice(0, 8).map((item) => (
                  <li key={item.id} className="px-6 py-3">
                    <p className="text-sm text-slate-700">{item.description}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{formatDateTime(item.timestamp)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 px-6 py-4">No recent activity</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
