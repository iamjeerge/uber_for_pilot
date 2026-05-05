import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { MissionStatusBadge } from '@/components/MissionStatusBadge'
import { usePilot, useVerifyPilot, useMissions } from '@/hooks/useApi'
import { formatDate, daysUntil } from '@/lib/utils'

export function PilotDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: pilot, isLoading } = usePilot(id!)
  const { data: allMissions = [] } = useMissions()
  const verify = useVerifyPilot()
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)

  const pilotMissions = allMissions.filter((m) => m.pilot_id === id)

  if (isLoading) {
    return (
      <div className="p-8 flex justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!pilot) return <div className="p-8 text-slate-500">Pilot not found.</div>

  return (
    <div className="p-8 space-y-6">
      <button
        onClick={() => navigate('/pilots')}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Pilots
      </button>

      {/* Profile */}
      <Card>
        <CardContent className="flex items-start gap-6 py-6">
          <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-2xl font-bold flex-shrink-0">
            {pilot.full_name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-slate-900">{pilot.full_name}</h2>
            <p className="text-slate-500 text-sm">{pilot.email}</p>
            {pilot.phone && <p className="text-slate-500 text-sm">{pilot.phone}</p>}
            {pilot.bio && <p className="text-slate-600 text-sm mt-2">{pilot.bio}</p>}
            <div className="flex gap-2 mt-3 flex-wrap">
              <Badge variant={pilot.verification_status === 'APPROVED' ? 'success' : pilot.verification_status === 'REJECTED' ? 'danger' : 'warning'}>
                {pilot.verification_status}
              </Badge>
              <Badge variant={pilot.is_available ? 'success' : 'secondary'}>
                {pilot.is_available ? 'Available' : 'Unavailable'}
              </Badge>
            </div>
          </div>

          {/* Verification actions */}
          {pilot.verification_status === 'PENDING' && !showRejectForm && (
            <div className="flex gap-2 flex-shrink-0">
              <Button
                size="sm"
                onClick={() => verify.mutate({ id: pilot.id, action: 'approve' })}
                loading={verify.isPending}
              >
                <CheckCircle className="w-4 h-4 mr-1" /> Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => setShowRejectForm(true)}
              >
                <XCircle className="w-4 h-4 mr-1" /> Reject
              </Button>
            </div>
          )}
        </CardContent>

        {showRejectForm && (
          <CardContent className="border-t border-slate-100">
            <p className="text-sm font-medium text-slate-700 mb-2">Rejection reason</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Provide reason for rejection…"
            />
            <div className="flex gap-2 mt-2">
              <Button
                size="sm"
                variant="danger"
                loading={verify.isPending}
                onClick={() => verify.mutate({ id: pilot.id, action: 'reject', reason: rejectReason }, { onSuccess: () => setShowRejectForm(false) })}
              >
                Confirm Rejection
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowRejectForm(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Certifications */}
      <Card>
        <CardHeader><CardTitle>Certifications</CardTitle></CardHeader>
        <CardContent className="p-0">
          {pilot.certifications && pilot.certifications.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Type</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Number</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Issued</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Expires</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {pilot.certifications.map((cert) => {
                  const days = daysUntil(cert.expires_at)
                  return (
                    <tr key={cert.id}>
                      <td className="px-6 py-3 font-medium">{cert.cert_type}</td>
                      <td className="px-6 py-3 text-slate-500">{cert.cert_number}</td>
                      <td className="px-6 py-3 text-slate-500">{formatDate(cert.issued_at)}</td>
                      <td className="px-6 py-3 text-slate-500">{formatDate(cert.expires_at)}</td>
                      <td className="px-6 py-3">
                        {days < 0 ? (
                          <Badge variant="danger"><AlertTriangle className="w-3 h-3 mr-1" />Expired</Badge>
                        ) : days < 30 ? (
                          <Badge variant="warning"><AlertTriangle className="w-3 h-3 mr-1" />{days}d left</Badge>
                        ) : (
                          <Badge variant="success">Valid</Badge>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="px-6 py-4 text-sm text-slate-500">No certifications on file.</p>
          )}
        </CardContent>
      </Card>

      {/* Drone fleet */}
      {pilot.drones && pilot.drones.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Drone Fleet</CardTitle></CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Make / Model</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Serial</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Payload</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Flight Time</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {pilot.drones.map((drone) => (
                  <tr key={drone.id}>
                    <td className="px-6 py-3 font-medium">{drone.make} {drone.model}</td>
                    <td className="px-6 py-3 text-slate-500">{drone.serial_number}</td>
                    <td className="px-6 py-3 text-slate-500">{drone.max_payload_kg ? `${drone.max_payload_kg} kg` : '—'}</td>
                    <td className="px-6 py-3 text-slate-500">{drone.max_flight_time_min ? `${drone.max_flight_time_min} min` : '—'}</td>
                    <td className="px-6 py-3">
                      <Badge variant={drone.is_active ? 'success' : 'secondary'}>
                        {drone.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Mission history */}
      <Card>
        <CardHeader><CardTitle>Mission History</CardTitle></CardHeader>
        <CardContent className="p-0">
          {pilotMissions.length === 0 ? (
            <p className="px-6 py-4 text-sm text-slate-500">No missions assigned.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pilotMissions.map((m) => (
                <li key={m.id}>
                  <Link
                    to={`/missions/${m.id}`}
                    className="flex items-center justify-between px-6 py-3 hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-800">{m.title}</p>
                      <p className="text-xs text-slate-500">{formatDate(m.created_at)}</p>
                    </div>
                    <MissionStatusBadge status={m.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
