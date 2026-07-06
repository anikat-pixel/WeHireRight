import { format } from 'date-fns'
import type { Candidate } from '../types'
import { STATUS_LABELS } from './constants'

export function exportCandidatesToCsv(candidates: Candidate[], filename: string) {
  const headers = [
    'Name',
    'Mobile',
    'Email',
    'Company',
    'Position',
    'Experience',
    'Location',
    'Recruiter',
    'Interview Date',
    'Status',
    'Remarks',
    'Revenue',
    'Created At',
  ]

  const rows = candidates.map((c) => [
    c.name,
    c.mobile,
    c.email,
    c.company,
    c.position,
    c.experience,
    c.location,
    c.recruiter?.full_name || '',
    c.interview_date ? format(new Date(c.interview_date), 'yyyy-MM-dd') : '',
    STATUS_LABELS[c.status],
    c.remarks,
    c.revenue.toString(),
    format(new Date(c.created_at), 'yyyy-MM-dd HH:mm'),
  ])

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${filename}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
