import { useState, useRef } from 'react'
import { Upload, Download, FileText, Image, File } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatDate } from '@/lib/utils'
import { useUploadAsset } from '@/hooks/useApi'
import type { MissionAsset } from '@/types'

interface Props {
  missionId: string
  assets: MissionAsset[]
}

function FileIcon({ fileType }: { fileType: string }) {
  if (fileType.startsWith('image/')) return <Image className="w-5 h-5 text-blue-500" />
  if (fileType === 'application/pdf') return <FileText className="w-5 h-5 text-red-500" />
  return <File className="w-5 h-5 text-slate-500" />
}

export function AssetGallery({ missionId, assets }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [assetKind, setAssetKind] = useState<MissionAsset['asset_kind']>('SITE_PHOTO')
  const upload = useUploadAsset()

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('asset_kind', assetKind)
    upload.mutate({ missionId, formData: fd })
    e.target.value = ''
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={assetKind}
          onChange={(e) => setAssetKind(e.target.value as MissionAsset['asset_kind'])}
          className="text-sm border border-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="BRIEFING">Briefing Doc</option>
          <option value="SITE_PHOTO">Site Photo</option>
          <option value="POST_MISSION">Post-Mission Report</option>
          <option value="OTHER">Other</option>
        </select>
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileInput.current?.click()}
          loading={upload.isPending}
        >
          <Upload className="w-4 h-4 mr-1" /> Upload
        </Button>
        <input ref={fileInput} type="file" className="hidden" onChange={handleUpload} />
      </div>

      {assets.length === 0 ? (
        <p className="text-sm text-slate-500 py-3 text-center">No assets uploaded yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {assets.map((asset) => (
            <li key={asset.id} className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2">
                <FileIcon fileType={asset.file_type} />
                <div>
                  <p className="text-sm font-medium text-slate-800">{asset.file_name}</p>
                  <p className="text-xs text-slate-500">{asset.asset_kind} • {formatDate(asset.uploaded_at)}</p>
                </div>
              </div>
              <a
                href={asset.file_url}
                download={asset.file_name}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                aria-label="Download"
              >
                <Download className="w-4 h-4" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
