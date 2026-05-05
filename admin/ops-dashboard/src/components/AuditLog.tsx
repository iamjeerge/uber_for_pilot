import { formatDateTime } from '@/lib/utils'
import { MissionStatusBadge } from '@/components/MissionStatusBadge'
import type { AuditLog as AuditLogType, MissionStatus } from '@/types'

interface Props {
  logs: AuditLogType[]
}

export function AuditLog({ logs }: Props) {
  if (!logs.length) {
    return <p className="text-sm text-slate-500 py-4 text-center">No audit log entries yet.</p>
  }

  return (
    <ol className="relative border-l border-slate-200 space-y-4 pl-4">
      {logs.map((log) => (
        <li key={log.id} className="relative">
          <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white" />
          <p className="text-xs text-slate-500">{formatDateTime(log.created_at)}</p>
          <p className="text-sm font-medium text-slate-800">{log.action}</p>
          {log.old_status && log.new_status && (
            <div className="flex items-center gap-2 text-xs mt-0.5">
              <MissionStatusBadge status={log.old_status as MissionStatus} />
              <span className="text-slate-400">→</span>
              <MissionStatusBadge status={log.new_status as MissionStatus} />
            </div>
          )}
          {log.note && <p className="text-xs text-slate-600 mt-1">{log.note}</p>}
        </li>
      ))}
    </ol>
  )
}
