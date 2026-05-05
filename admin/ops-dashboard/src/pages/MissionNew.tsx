import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, MapPin } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { GeoMap } from '@/components/GeoMap'
import { WeatherWidget } from '@/components/WeatherWidget'
import { useCreateMission, useNearestPilots } from '@/hooks/useApi'
import type { MissionType } from '@/types'

const schema = z.object({
  title: z.string().min(1, 'Title required'),
  mission_type: z.string().min(1),
  scheduled_at: z.string().optional(),
  notes: z.string().optional(),
  pilot_id: z.string().optional(),
})

type FormData = z.infer<typeof schema>

const MISSION_TYPES: MissionType[] = ['SURVEY', 'INSPECTION', 'DELIVERY', 'SURVEILLANCE', 'PHOTOGRAPHY', 'OTHER']

export function MissionNew() {
  const navigate = useNavigate()
  const [pin, setPin] = useState<[number, number] | null>(null)
  const createMission = useCreateMission()
  const { data: nearestPilots = [] } = useNearestPilots(pin?.[0], pin?.[1])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    if (!pin) return
    const [latitude, longitude] = pin
    const result = await createMission.mutateAsync({
      ...data,
      mission_type: data.mission_type as MissionType,
      latitude,
      longitude,
    })
    navigate(`/missions/${result.id}`)
  }

  return (
    <div className="p-8">
      <button
        onClick={() => navigate('/missions')}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Missions
      </button>

      <h1 className="text-2xl font-bold text-slate-900 mb-6">Plan New Mission</h1>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Form */}
          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Mission Details</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Mission Title"
                  id="title"
                  placeholder="Survey of Site A"
                  error={errors.title?.message}
                  {...register('title')}
                />
                <Select
                  label="Mission Type"
                  id="mission_type"
                  options={MISSION_TYPES.map((t) => ({ value: t, label: t }))}
                  error={errors.mission_type?.message}
                  {...register('mission_type')}
                />
                <Input
                  label="Scheduled Date"
                  id="scheduled_at"
                  type="datetime-local"
                  {...register('scheduled_at')}
                />
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium text-slate-700">Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Mission notes…"
                    className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    {...register('notes')}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Pilot selector */}
            {nearestPilots.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Nearest Available Pilots</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <ul className="divide-y divide-slate-100">
                    {nearestPilots.map(({ pilot, distance_km }) => (
                      <label key={pilot.id} className="flex items-center gap-3 px-6 py-3 cursor-pointer hover:bg-slate-50">
                        <input type="radio" value={pilot.id} {...register('pilot_id')} className="accent-blue-600" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-slate-800">{pilot.full_name}</p>
                          <p className="text-xs text-slate-500">{distance_km.toFixed(1)} km away</p>
                        </div>
                      </label>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {!pin && (
              <p className="flex items-center gap-2 text-sm text-slate-500 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3">
                <MapPin className="w-4 h-4 text-yellow-500" />
                Click the map to set the mission location
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              loading={createMission.isPending}
              disabled={!pin}
            >
              Create Mission
            </Button>
          </div>

          {/* Right: Map + Weather */}
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle>Mission Location</CardTitle></CardHeader>
              <CardContent>
                <GeoMap
                  onMapClick={(lat, lng) => setPin([lat, lng])}
                  selectedPin={pin ?? undefined}
                  className="h-72"
                />
                {pin && (
                  <p className="text-xs text-slate-500 mt-2">
                    Lat: {pin[0].toFixed(6)}, Lng: {pin[1].toFixed(6)}
                  </p>
                )}
              </CardContent>
            </Card>

            {pin && <WeatherWidget lat={pin[0]} lng={pin[1]} />}
          </div>
        </div>
      </form>
    </div>
  )
}
