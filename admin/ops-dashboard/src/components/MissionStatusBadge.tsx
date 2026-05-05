import { Badge } from '@/components/ui/Badge'
import type { MissionStatus } from '@/types'

const statusConfig: Record<MissionStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'secondary' }> = {
  DRAFT: { label: 'Draft', variant: 'secondary' },
  BRIEFED: { label: 'Briefed', variant: 'info' },
  DISPATCHED: { label: 'Dispatched', variant: 'warning' },
  IN_PROGRESS: { label: 'In Progress', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'default' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
}

export function MissionStatusBadge({ status }: { status: MissionStatus }) {
  const config = statusConfig[status] ?? { label: status, variant: 'default' as const }
  return <Badge variant={config.variant}>{config.label}</Badge>
}
