import { Link } from 'react-router-dom'
import { AlertTriangle, Mail } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useExpiringCerts } from '@/hooks/useApi'
import { formatDate } from '@/lib/utils'

export function Compliance() {
  const { data: certs = [], isLoading } = useExpiringCerts()

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Compliance</h1>
        <p className="text-slate-500 text-sm mt-1">Certifications expiring within 30 days</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      ) : certs.length === 0 ? (
        <Card>
          <CardContent className="text-center py-16">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-slate-700 font-medium">All certifications are current</p>
            <p className="text-slate-500 text-sm mt-1">No certifications expiring in the next 30 days.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Pilot</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Cert Type</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Expires</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Days Left</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {certs.map((cert, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <Link
                        to={`/pilots/${cert.pilot_id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {cert.pilot_name}
                      </Link>
                      <p className="text-xs text-slate-500">{cert.pilot_email}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{cert.cert_type}</td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(cert.expires_at)}</td>
                    <td className="px-6 py-4">
                      {cert.days_until_expiry < 0 ? (
                        <Badge variant="danger">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          Expired
                        </Badge>
                      ) : cert.days_until_expiry < 7 ? (
                        <Badge variant="danger">{cert.days_until_expiry}d</Badge>
                      ) : (
                        <Badge variant="warning">{cert.days_until_expiry}d</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Button
                        size="sm"
                        variant="outline"
                        title="Send email reminder (coming soon)"
                        disabled
                      >
                        <Mail className="w-3 h-3 mr-1" /> Remind
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
