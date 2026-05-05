import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { GeoMap } from '@/components/GeoMap'
import { usePilotLocations, useMissions } from '@/hooks/useApi'

export function LiveMap() {
  const { data: pilotLocations = [], dataUpdatedAt } = usePilotLocations()
  const { data: missions = [] } = useMissions('IN_PROGRESS')

  const activePilots = pilotLocations.filter((p) => p.is_available)
  const busyPilots = pilotLocations.filter((p) => !p.is_available)

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Map</h1>
          <p className="text-slate-500 text-sm mt-1">
            Real-time pilot locations · Last updated {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : '—'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-sm text-slate-600">
            <span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Available ({activePilots.length})
          </div>
          <div className="flex items-center gap-1.5 text-sm text-slate-600">
            <span className="w-3 h-3 rounded-full bg-slate-400 inline-block" /> On mission ({busyPilots.length})
          </div>
          <div className="flex items-center gap-1.5 text-sm text-slate-600">
            <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" /> Missions ({missions.length})
          </div>
        </div>
      </div>

      <Card className="mb-6">
        <CardContent className="p-0">
          <GeoMap
            pilots={pilotLocations}
            missions={missions}
            className="h-[calc(100vh-20rem)]"
          />
        </CardContent>
      </Card>

      {/* Active mission list */}
      {missions.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Active Missions</CardTitle></CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-slate-100">
              {missions.map((m) => (
                <li key={m.id} className="flex items-center justify-between px-6 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{m.title}</p>
                    <p className="text-xs text-slate-500">
                      {m.latitude.toFixed(4)}, {m.longitude.toFixed(4)}
                    </p>
                  </div>
                  {m.pilot && (
                    <p className="text-sm text-slate-600">{m.pilot.full_name}</p>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
