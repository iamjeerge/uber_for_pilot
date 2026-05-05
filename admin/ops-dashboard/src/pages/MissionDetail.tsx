import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Send } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { MissionStatusBadge } from '@/components/MissionStatusBadge'
import { AuditLog } from '@/components/AuditLog'
import { AssetGallery } from '@/components/AssetGallery'
import { GeoMap } from '@/components/GeoMap'
import { useMission, useTransitionMission, useSendMessage } from '@/hooks/useApi'
import { formatDate, formatDateTime } from '@/lib/utils'
import type { MissionStatus } from '@/types'

const TRANSITION_ACTIONS: Partial<Record<MissionStatus, { action: string; label: string; variant: 'primary' | 'danger' | 'secondary' }[]>> = {
  DRAFT: [{ action: 'brief', label: 'Brief Mission', variant: 'primary' }],
  BRIEFED: [
    { action: 'dispatch', label: 'Dispatch', variant: 'primary' },
    { action: 'cancel', label: 'Cancel', variant: 'danger' },
  ],
  DISPATCHED: [{ action: 'cancel', label: 'Cancel', variant: 'danger' }],
  IN_PROGRESS: [],
  COMPLETED: [],
  CANCELLED: [],
}

export function MissionDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: mission, isLoading } = useMission(id!)
  const transition = useTransitionMission()
  const sendMsg = useSendMessage()
  const [messageBody, setMessageBody] = useState('')
  const [transitionNote, setTransitionNote] = useState('')

  if (isLoading) {
    return (
      <div className="p-8 flex justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!mission) return <div className="p-8 text-slate-500">Mission not found.</div>

  const actions = TRANSITION_ACTIONS[mission.status] ?? []

  function handleTransition(action: string) {
    transition.mutate({ id: mission!.id, action, note: transitionNote || undefined })
    setTransitionNote('')
  }

  function handleSendMessage() {
    if (!messageBody.trim()) return
    sendMsg.mutate({ missionId: mission!.id, body: messageBody })
    setMessageBody('')
  }

  return (
    <div className="p-8 space-y-6">
      <button
        onClick={() => navigate('/missions')}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Missions
      </button>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{mission.title}</h1>
          <div className="flex items-center gap-2 mt-2">
            <MissionStatusBadge status={mission.status} />
            <span className="text-xs text-slate-500">{mission.mission_type}</span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">Created {formatDate(mission.created_at)}</span>
          </div>
        </div>

        {/* Transition actions */}
        {actions.length > 0 && (
          <div className="flex items-center gap-2">
            {actions.map((a) => (
              <Button
                key={a.action}
                size="sm"
                variant={a.variant}
                loading={transition.isPending}
                onClick={() => handleTransition(a.action)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Mission info */}
          <Card>
            <CardHeader><CardTitle>Mission Info</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-500">Scheduled</p>
                <p className="font-medium">{mission.scheduled_at ? formatDate(mission.scheduled_at) : 'Not scheduled'}</p>
              </div>
              {mission.pilot && (
                <div>
                  <p className="text-slate-500">Assigned Pilot</p>
                  <Link to={`/pilots/${mission.pilot.id}`} className="font-medium text-blue-600 hover:underline">
                    {mission.pilot.full_name}
                  </Link>
                </div>
              )}
              {mission.notes && (
                <div className="col-span-2">
                  <p className="text-slate-500">Notes</p>
                  <p className="font-medium">{mission.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Map */}
          <Card>
            <CardHeader><CardTitle>Location</CardTitle></CardHeader>
            <CardContent>
              <GeoMap
                center={[mission.latitude, mission.longitude]}
                zoom={13}
                selectedPin={[mission.latitude, mission.longitude]}
                className="h-64"
              />
              <p className="text-xs text-slate-500 mt-2">
                {mission.latitude.toFixed(6)}, {mission.longitude.toFixed(6)}
                {mission.altitude_m && ` · ${mission.altitude_m}m AGL`}
              </p>
            </CardContent>
          </Card>

          {/* Message thread */}
          <Card>
            <CardHeader><CardTitle>Messages</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
                {mission.messages && mission.messages.length > 0 ? (
                  mission.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col gap-0.5 ${msg.sender_role === 'COORDINATOR' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`px-3 py-2 rounded-xl text-sm max-w-xs ${
                          msg.sender_role === 'COORDINATOR'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {msg.body}
                      </div>
                      <p className="text-xs text-slate-400">{formatDateTime(msg.sent_at)}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500 text-center py-4">No messages yet.</p>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Type a message…"
                  className="flex-1 text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button size="sm" onClick={handleSendMessage} loading={sendMsg.isPending}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Assets */}
          <Card>
            <CardHeader><CardTitle>Assets</CardTitle></CardHeader>
            <CardContent>
              <AssetGallery missionId={mission.id} assets={mission.assets ?? []} />
            </CardContent>
          </Card>

          {/* Audit log */}
          <Card>
            <CardHeader><CardTitle>Audit Log</CardTitle></CardHeader>
            <CardContent>
              <AuditLog logs={mission.audit_logs ?? []} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
