import { CheckCircle, Clock, XCircle, AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { formatDate, daysUntil } from '@/lib/utils'
import type { Pilot } from '@/types'

interface Props {
  pilot: Pilot
}

function VerificationBadge({ status }: { status: Pilot['verification_status'] }) {
  if (status === 'APPROVED') return <Badge variant="success"><CheckCircle className="w-3 h-3 mr-1" />Verified</Badge>
  if (status === 'REJECTED') return <Badge variant="danger"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>
  return <Badge variant="warning"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
}

export function PilotComplianceCard({ pilot }: Props) {
  const nearestExpiry = pilot.certifications?.reduce<string | undefined>((earliest, c) => {
    if (!earliest) return c.expires_at
    return c.expires_at < earliest ? c.expires_at : earliest
  }, undefined)

  const daysLeft = nearestExpiry ? daysUntil(nearestExpiry) : null
  const certBadge =
    daysLeft === null ? null : daysLeft < 0
      ? <Badge variant="danger"><AlertTriangle className="w-3 h-3 mr-1" />Expired</Badge>
      : daysLeft < 30
      ? <Badge variant="warning"><AlertTriangle className="w-3 h-3 mr-1" />Expiring in {daysLeft}d</Badge>
      : <Badge variant="success">Certs Valid</Badge>

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-900">{pilot.full_name}</p>
          <p className="text-xs text-slate-500">{pilot.email}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <VerificationBadge status={pilot.verification_status} />
          {certBadge}
          <Badge variant={pilot.is_available ? 'success' : 'secondary'}>
            {pilot.is_available ? 'Available' : 'Unavailable'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}
