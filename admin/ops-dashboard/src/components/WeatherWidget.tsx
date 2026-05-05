import { Wind, Droplets, Eye, CheckCircle, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useWeather } from '@/hooks/useApi'

interface Props {
  lat: number
  lng: number
  date?: string
}

export function WeatherWidget({ lat, lng, date }: Props) {
  const { data, isLoading, error } = useWeather(lat, lng, date)

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-24">
          <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full" />
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="text-sm text-slate-500 py-4">Weather data unavailable</CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Weather Suitability</CardTitle>
          {data.is_suitable_for_flight ? (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
              <CheckCircle className="w-4 h-4" /> Flight OK
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-red-600 font-medium">
              <XCircle className="w-4 h-4" /> Not Suitable
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-lg font-semibold text-slate-800 mb-3">{data.condition}</p>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div className="flex flex-col items-center gap-1">
            <Wind className="w-4 h-4 text-slate-500" />
            <span className="font-medium">{data.wind_speed_kmh} km/h</span>
            <span className="text-xs text-slate-500">Wind</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Droplets className="w-4 h-4 text-slate-500" />
            <span className="font-medium">{data.precipitation_mm} mm</span>
            <span className="text-xs text-slate-500">Precip</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Eye className="w-4 h-4 text-slate-500" />
            <span className="font-medium">{data.visibility_km} km</span>
            <span className="text-xs text-slate-500">Visibility</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
