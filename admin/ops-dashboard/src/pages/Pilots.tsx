import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, ChevronRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { usePilots } from '@/hooks/useApi'
import { formatDate } from '@/lib/utils'
import type { Pilot } from '@/types'

function VerificationBadge({ status }: { status: Pilot['verification_status'] }) {
  const map = {
    APPROVED: <Badge variant="success">Approved</Badge>,
    REJECTED: <Badge variant="danger">Rejected</Badge>,
    PENDING: <Badge variant="warning">Pending</Badge>,
  }
  return map[status] ?? <Badge>{status}</Badge>
}

export function Pilots() {
  const [search, setSearch] = useState('')
  const [availability, setAvailability] = useState('')
  const [verification, setVerification] = useState('')

  const { data: pilots = [], isLoading } = usePilots({
    is_available: availability === 'available' ? true : availability === 'unavailable' ? false : undefined,
    verification_status: verification || undefined,
  })

  const filtered = pilots.filter((p) =>
    p.full_name.toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pilots</h1>
          <p className="text-slate-500 text-sm mt-1">{filtered.length} pilots</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="flex items-center gap-4 flex-wrap py-4">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search pilots…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <Select
            options={[
              { value: '', label: 'All Availability' },
              { value: 'available', label: 'Available' },
              { value: 'unavailable', label: 'Unavailable' },
            ]}
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="w-44"
          />
          <Select
            options={[
              { value: '', label: 'All Verification' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
            value={verification}
            onChange={(e) => setVerification(e.target.value)}
            className="w-44"
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="text-center py-12 text-slate-500">No pilots found</div>
            ) : (
              filtered.map((pilot) => (
                <Link
                  key={pilot.id}
                  to={`/pilots/${pilot.id}`}
                  className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm flex-shrink-0">
                    {pilot.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{pilot.full_name}</p>
                    <p className="text-xs text-slate-500">{pilot.email}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <VerificationBadge status={pilot.verification_status} />
                    <Badge variant={pilot.is_available ? 'success' : 'secondary'}>
                      {pilot.is_available ? 'Available' : 'Unavailable'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-400 w-24 text-right hidden sm:block">
                    Joined {formatDate(pilot.created_at)}
                  </p>
                  <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                </Link>
              ))
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
