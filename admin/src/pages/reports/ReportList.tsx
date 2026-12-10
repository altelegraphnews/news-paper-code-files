import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { clsx } from 'clsx'
import { RefreshCw, Flag, ExternalLink, Mail } from 'lucide-react'
import { reportsApi, type Report, type ReportStatus } from '../../api/reports'
import { Badge } from '../../components/ui/Badge'
import { Pagination } from '../../components/ui/Pagination'
import { timeAgo } from '../../utils/dateUtils'

const KIND_LABELS: Record<string, string> = {
  problem: 'مشكلة في الموقع',
  correction: 'خطأ في مقال',
  suggestion: 'اقتراح تعديل',
  other: 'أخرى',
}

const STATUS_LABELS: Record<ReportStatus, string> = {
  new: 'جديد',
  in_progress: 'قيد المعالجة',
  resolved: 'تمّت المعالجة',
  dismissed: 'مُستبعَد',
}

const STATUS_VARIANTS: Record<ReportStatus, 'danger' | 'warning' | 'success' | 'default'> = {
  new: 'danger',
  in_progress: 'warning',
  resolved: 'success',
  dismissed: 'default',
}

const TABS: { value: ReportStatus | ''; label: string }[] = [
  { value: 'new', label: 'جديد' },
  { value: 'in_progress', label: 'قيد المعالجة' },
  { value: 'resolved', label: 'تمّت المعالجة' },
  { value: 'dismissed', label: 'مُستبعَد' },
  { value: '', label: 'الكل' },
]

export default function ReportList() {
  const [reports, setReports] = useState<Report[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('new')
  const limit = 20

  const load = useCallback(() => {
    setLoading(true)
    reportsApi.list({ status: statusFilter || undefined, page, limit })
      .then((res) => {
        setReports(res.data?.data || [])
        setTotal(res.data?.meta?.pagination?.total || 0)
      })
      .catch(() => toast.error('فشل في تحميل البلاغات'))
      .finally(() => setLoading(false))
  }, [statusFilter, page])

  useEffect(() => { load() }, [load])

  const setStatus = async (report: Report, status: ReportStatus) => {
    try {
      const res = await reportsApi.update(report._id, { status })
      const updated: Report = res.data?.data
      setReports((prev) =>
        statusFilter && statusFilter !== status
          ? prev.filter((r) => r._id !== report._id)
          : prev.map((r) => (r._id === report._id ? updated : r))
      )
      if (statusFilter && statusFilter !== status) setTotal((t) => Math.max(0, t - 1))
      toast.success(`تم: ${STATUS_LABELS[status]}`)
    } catch {
      toast.error('فشل في تحديث البلاغ')
    }
  }

  return (
    <div className="p-6 space-y-5 max-w-6xl" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">البلاغات والاقتراحات</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            ما يرسله القرّاء من نموذج «الإبلاغ عن مشكلة أو اقتراح تعديل» · {total.toLocaleString('ar')} بلاغ
          </p>
        </div>
        <button onClick={load} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors" aria-label="تحديث">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-md p-1 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setPage(1) }}
            className={clsx(
              'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
              statusFilter === tab.value
                ? 'bg-surface dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/50">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 space-y-2">
                <div className="h-4 w-1/4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                <div className="h-3 w-2/3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 text-center text-gray-400 dark:text-gray-500">
            <Flag className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">لا توجد بلاغات في هذه الفئة</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/50">
            {reports.map((r) => (
              <div key={r._id} className="p-4 space-y-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="info">{KIND_LABELS[r.kind] || r.kind}</Badge>
                  <Badge variant={STATUS_VARIANTS[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                  <span className="text-xs text-gray-400">{timeAgo(r.createdAt)}</span>
                  {r.handledBy?.name && r.status !== 'new' && (
                    <span className="text-xs text-gray-400">· {r.handledBy.name}</span>
                  )}
                </div>

                <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line leading-relaxed">{r.message}</p>

                <div className="flex items-center gap-4 flex-wrap text-xs text-gray-500 dark:text-gray-400">
                  {(r.name || r.email) && (
                    <span className="flex items-center gap-1.5">
                      {r.name || 'قارئ'}
                      {r.email && (
                        <a href={`mailto:${r.email}`} dir="ltr" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                          <Mail className="w-3.5 h-3.5" />{r.email}
                        </a>
                      )}
                    </span>
                  )}
                  {r.pageUrl && /^https?:\/\//i.test(r.pageUrl) && (
                    <a href={r.pageUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline max-w-md truncate" dir="ltr">
                      <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">{decodeURIComponentSafe(r.pageUrl)}</span>
                    </a>
                  )}
                  {r.pageUrl && !/^https?:\/\//i.test(r.pageUrl) && <span dir="ltr">{r.pageUrl}</span>}
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  {(Object.keys(STATUS_LABELS) as ReportStatus[])
                    .filter((s) => s !== r.status)
                    .map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(r, s)}
                        className="px-2.5 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                      >
                        {STATUS_LABELS[s]}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {total > limit && (
        <Pagination currentPage={page} totalPages={Math.ceil(total / limit)} onPageChange={setPage} totalItems={total} pageSize={limit} />
      )}
    </div>
  )
}

function decodeURIComponentSafe(url: string) {
  try { return decodeURI(url) } catch { return url }
}
